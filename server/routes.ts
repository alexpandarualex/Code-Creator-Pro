import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "./db";
import cors from "cors";
import multer from "multer";
import { storage } from "./storage";
import { widgetScript } from "./widget-content";
import { z } from "zod";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
import {
  insertTenantSchema,
  insertDomainSchema,
  insertKnowledgeDocumentSchema,
  insertPricingVersionSchema,
  insertPricingItemSchema,
  insertQuoteRequestSchema,
  insertOfferSchema,
  insertTemplateSchema,
  insertOutboxEventSchema,
  insertMessageSchema,
} from "@shared/schema";
import { aiService } from "./ai-service";
import { createGeminiLiveProxy } from "./gemini-live";
import { pricingEngine } from "./pricing-engine";
import { templateEngine } from "./template-engine";
import { authService, requireAuth, requireSuperAdmin } from "./auth";
import { sendTestEmail, sendNewQuoteNotification, sendOfferEmail } from "./email-service";

async function ensureDemoTenant(): Promise<string> {
  const tenants = await storage.getTenants();
  if (tenants.length > 0) {
    return tenants[0].id;
  }
  
  const tenant = await storage.createTenant({
    name: "Demo Company",
    settingsJson: { defaultCurrency: "EUR" },
  });
  return tenant.id;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  const tenantId = await ensureDemoTenant();

  // Trust proxy for production (Replit uses reverse proxy)
  if (process.env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
  }

  // CORS for widget endpoints - must be before session middleware
  app.use("/api/widget", cors({ origin: true }));

  // Session configuration with PostgreSQL store for production
  const PgSession = connectPgSimple(session);
  
  app.use(
    session({
      store: new PgSession({
        pool: pool,
        tableName: "session",
        createTableIfMissing: true,
      }),
      secret: process.env.SESSION_SECRET || "voicecrm-secret-key-2024",
      resave: false,
      saveUninitialized: false,
      proxy: process.env.NODE_ENV === "production",
      cookie: {
        secure: process.env.NODE_ENV === "production",
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      },
    })
  );

  // ========== AUTHENTICATION ==========
  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;
      
      if (!email || !password) {
        return res.status(400).json({ error: "Email și parola sunt obligatorii" });
      }

      const user = await authService.authenticateUser(email, password);
      if (!user) {
        return res.status(401).json({ error: "Email sau parolă incorecte" });
      }

      // Get domain info
      const domain = user.domainId ? await storage.getDomain(user.domainId) : null;

      // Set session
      req.session.userId = user.id;
      req.session.domainId = user.domainId || "";
      req.session.tenantId = user.tenantId || "";
      req.session.userRole = user.role;
      req.session.userEmail = user.email;
      req.session.userName = user.name || "";

      res.json({
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          domainId: user.domainId,
          tenantId: user.tenantId,
        },
        domain: domain ? {
          id: domain.id,
          name: domain.name,
          slug: domain.slug,
          companyName: domain.companyName,
        } : null,
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Eroare la autentificare" });
    }
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Eroare la deconectare" });
      }
      res.json({ message: "Deconectat cu succes" });
    });
  });

  app.get("/api/auth/me", async (req: Request, res: Response) => {
    if (!req.session?.userId) {
      return res.status(401).json({ error: "Neautentificat" });
    }

    try {
      const user = await storage.getUser(req.session.userId);
      if (!user) {
        return res.status(401).json({ error: "Utilizator negăsit" });
      }

      const domain = user.domainId ? await storage.getDomain(user.domainId) : null;

      res.json({
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          domainId: user.domainId,
          tenantId: user.tenantId,
        },
        domain: domain ? {
          id: domain.id,
          name: domain.name,
          slug: domain.slug,
          companyName: domain.companyName,
          primaryColor: domain.primaryColor,
        } : null,
      });
    } catch (error) {
      res.status(500).json({ error: "Eroare la verificare sesiune" });
    }
  });

  // ========== PUBLIC ENDPOINTS (no auth) ==========
  app.get("/api/public/domain/:slug", async (req: Request, res: Response) => {
    try {
      const { slug } = req.params;
      // Try to find by slug directly or with .ro suffix
      let domain = await storage.getDomainBySlug(slug);
      if (!domain) {
        domain = await storage.getDomainBySlug(`${slug}.ro`);
      }
      if (!domain) {
        return res.status(404).json({ error: "Domeniu negăsit" });
      }
      
      res.json({
        id: domain.id,
        name: domain.name,
        slug: domain.slug,
        companyName: domain.companyName,
        primaryColor: domain.primaryColor,
      });
    } catch (error) {
      res.status(500).json({ error: "Eroare la căutare domeniu" });
    }
  });

  // ========== SUPER ADMIN ENDPOINTS ==========
  app.get("/api/admin/stats", requireSuperAdmin, async (req: Request, res: Response) => {
    try {
      const domains = await storage.getDomainsByTenant(tenantId);
      const users = await storage.getUsers(tenantId);
      const quotes = await storage.getQuoteRequestsByDomain(tenantId);
      const offers = await storage.getOffersByDomain(tenantId);
      
      const totalRevenue = offers
        .filter((o: any) => o.status === "sent" || o.status === "approved")
        .reduce((sum: number, o: any) => sum + (Number(o.totalAmount) || 0), 0);
      
      res.json({
        totalDomains: domains.length,
        totalUsers: users.length,
        totalQuotes: quotes.length,
        totalOffers: offers.length,
        totalRevenue,
      });
    } catch (error) {
      res.status(500).json({ error: "Eroare la încărcarea statisticilor" });
    }
  });

  app.get("/api/admin/domains", requireSuperAdmin, async (req: Request, res: Response) => {
    try {
      const domains = await storage.getDomainsByTenant(tenantId);
      res.json(domains);
    } catch (error) {
      res.status(500).json({ error: "Eroare la încărcarea domeniilor" });
    }
  });

  app.post("/api/admin/domains", requireSuperAdmin, async (req: Request, res: Response) => {
    try {
      const { name, slug, companyName, description } = req.body;
      
      if (!name || !slug) {
        return res.status(400).json({ error: "Numele și slug-ul sunt obligatorii" });
      }
      
      // Sanitize slug - remove protocol and trailing slashes
      let cleanSlug = slug.trim()
        .replace(/^https?:\/\//, '')
        .replace(/^www\./, '')
        .replace(/\/+$/, '')
        .toLowerCase();
      
      // Check if slug already exists
      const existingDomain = await storage.getDomainBySlug(cleanSlug);
      if (existingDomain) {
        return res.status(400).json({ error: "Acest slug există deja" });
      }
      
      console.log("Creating domain with slug:", cleanSlug);
      
      const domain = await storage.createDomain({
        tenantId,
        name,
        slug: cleanSlug,
        companyName,
        description,
        aiSystemPrompt: `Ești un asistent AI pentru ${companyName || name}.`,
        extractionSchemaJson: {
          requiredFields: [
            { name: "clientName", type: "string", label: "Nume client", description: "Numele clientului", required: true },
            { name: "description", type: "string", label: "Descriere", description: "Descrierea cererii", required: true },
          ]
        },
        offerRequirementsJson: { requiredApproval: true, validityDays: 30 },
        pricingLogicType: "standard",
        isActive: true,
      });
      
      console.log("Domain created successfully:", domain.id);
      res.status(201).json(domain);
    } catch (error: any) {
      console.error("Error creating domain:", error);
      const message = error?.message || "Eroare la crearea domeniului";
      res.status(500).json({ error: message });
    }
  });

  app.get("/api/admin/users", requireSuperAdmin, async (req: Request, res: Response) => {
    try {
      const users = await storage.getUsers(tenantId);
      res.json(users.map(u => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        domainId: u.domainId,
        isActive: u.isActive,
      })));
    } catch (error) {
      res.status(500).json({ error: "Eroare la încărcarea utilizatorilor" });
    }
  });

  // ========== TENANTS ==========
  app.get("/api/tenants", async (req: Request, res: Response) => {
    try {
      const tenants = await storage.getTenants();
      res.json(tenants);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch tenants" });
    }
  });

  app.get("/api/tenants/:id", async (req: Request, res: Response) => {
    try {
      const tenant = await storage.getTenant(req.params.id);
      if (!tenant) return res.status(404).json({ error: "Tenant not found" });
      res.json(tenant);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch tenant" });
    }
  });

  // ========== DOMAINS ==========
  app.get("/api/domains", async (req: Request, res: Response) => {
    try {
      const domains = await storage.getDomainsByTenant(tenantId);
      res.json(domains);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch domains" });
    }
  });

  app.get("/api/domains/:id", async (req: Request, res: Response) => {
    try {
      const domain = await storage.getDomain(req.params.id);
      if (!domain) return res.status(404).json({ error: "Domain not found" });
      if (domain.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      res.json(domain);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch domain" });
    }
  });

  app.post("/api/domains", async (req: Request, res: Response) => {
    try {
      const data = insertDomainSchema.parse({ ...req.body, tenantId });
      const domain = await storage.createDomain(data);
      await storage.createOutboxEvent({
        tenantId,
        domainId: domain.id,
        eventType: "domain.created",
        payloadJson: { domainId: domain.id, name: domain.name },
      });
      res.status(201).json(domain);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create domain" });
    }
  });

  app.patch("/api/domains/:id", async (req: Request, res: Response) => {
    try {
      const existing = await storage.getDomain(req.params.id);
      if (!existing) return res.status(404).json({ error: "Domain not found" });
      if (existing.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      const oldValue = { ...existing };
      const domain = await storage.updateDomain(req.params.id, req.body);
      
      await storage.createAuditLog({
        tenantId,
        domainId: domain!.id,
        action: "update",
        entityType: "domain",
        entityId: domain!.id,
        oldValue,
        newValue: domain,
      });
      
      res.json(domain);
    } catch (error) {
      res.status(500).json({ error: "Failed to update domain" });
    }
  });

  app.delete("/api/domains/:id", async (req: Request, res: Response) => {
    try {
      const existing = await storage.getDomain(req.params.id);
      if (!existing) return res.status(404).json({ error: "Domain not found" });
      if (existing.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      await storage.deleteDomain(req.params.id);
      
      await storage.createAuditLog({
        tenantId,
        domainId: req.params.id,
        action: "delete",
        entityType: "domain",
        entityId: req.params.id,
        oldValue: existing,
      });
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete domain" });
    }
  });

  app.post("/api/domains/:id/test-email", async (req: Request, res: Response) => {
    try {
      const domain = await storage.getDomain(req.params.id);
      if (!domain) return res.status(404).json({ error: "Domain not found" });
      if (domain.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      if (!domain.smtpHost || !domain.smtpUser || !domain.smtpPassword) {
        return res.status(400).json({ error: "SMTP nu este configurat complet" });
      }
      
      const result = await sendTestEmail(domain);
      
      await storage.createAuditLog({
        tenantId,
        domainId: domain.id,
        action: "test_email",
        entityType: "domain",
        entityId: domain.id,
        newValue: { messageId: result.messageId },
      });
      
      res.json({ success: true, messageId: result.messageId });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Eroare la trimiterea email-ului de test";
      res.status(500).json({ error: message });
    }
  });

  // ========== KNOWLEDGE DOCUMENTS ==========
  app.get("/api/knowledge-documents", async (req: Request, res: Response) => {
    try {
      const domainId = req.query.domainId as string;
      if (!domainId) return res.status(400).json({ error: "domainId required" });
      const docs = await storage.getKnowledgeDocumentsByDomain(tenantId, domainId);
      res.json(docs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch documents" });
    }
  });

  app.post("/api/knowledge-documents", async (req: Request, res: Response) => {
    try {
      const data = insertKnowledgeDocumentSchema.parse({ ...req.body, tenantId });
      const doc = await storage.createKnowledgeDocument(data);
      
      await storage.createAuditLog({
        tenantId,
        domainId: doc.domainId,
        action: "create",
        entityType: "knowledge_document",
        entityId: doc.id,
        newValue: { filename: doc.filename, type: doc.type },
      });
      
      await storage.createOutboxEvent({
        tenantId,
        domainId: doc.domainId,
        eventType: "knowledge_document.created",
        payloadJson: { documentId: doc.id, filename: doc.filename },
      });
      
      res.status(201).json(doc);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create document" });
    }
  });

  app.patch("/api/knowledge-documents/:id", async (req: Request, res: Response) => {
    try {
      const existing = await storage.getKnowledgeDocument(req.params.id);
      if (!existing) return res.status(404).json({ error: "Document not found" });
      if (existing.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      const doc = await storage.updateKnowledgeDocument(req.params.id, req.body);
      
      await storage.createAuditLog({
        tenantId,
        domainId: doc!.domainId,
        action: "update",
        entityType: "knowledge_document",
        entityId: doc!.id,
        oldValue: existing,
        newValue: doc,
      });
      
      res.json(doc);
    } catch (error) {
      res.status(500).json({ error: "Failed to update document" });
    }
  });

  app.delete("/api/knowledge-documents/:id", async (req: Request, res: Response) => {
    try {
      const existing = await storage.getKnowledgeDocument(req.params.id);
      if (!existing) return res.status(404).json({ error: "Document not found" });
      if (existing.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      await storage.deleteKnowledgeDocument(req.params.id);
      
      await storage.createAuditLog({
        tenantId,
        domainId: existing.domainId,
        action: "delete",
        entityType: "knowledge_document",
        entityId: req.params.id,
        oldValue: existing,
      });
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete document" });
    }
  });

  // ========== PRICING VERSIONS ==========
  app.get("/api/pricing-versions", async (req: Request, res: Response) => {
    try {
      const domainId = req.query.domainId as string;
      if (!domainId) return res.status(400).json({ error: "domainId required" });
      const versions = await storage.getPricingVersionsByDomain(tenantId, domainId);
      res.json(versions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch pricing versions" });
    }
  });

  app.post("/api/pricing-versions", async (req: Request, res: Response) => {
    try {
      const data = insertPricingVersionSchema.parse({ ...req.body, tenantId });
      const version = await storage.createPricingVersion(data);
      
      await storage.createAuditLog({
        tenantId,
        domainId: version.domainId,
        action: "create",
        entityType: "pricing_version",
        entityId: version.id,
        newValue: { name: version.name, isActive: version.isActive },
      });
      
      await storage.createOutboxEvent({
        tenantId,
        domainId: version.domainId,
        eventType: "pricing_version.created",
        payloadJson: { versionId: version.id, name: version.name },
      });
      
      res.status(201).json(version);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create pricing version" });
    }
  });

  app.patch("/api/pricing-versions/:id", async (req: Request, res: Response) => {
    try {
      const existing = await storage.getPricingVersion(req.params.id);
      if (!existing) return res.status(404).json({ error: "Version not found" });
      if (existing.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      const version = await storage.updatePricingVersion(req.params.id, req.body);
      
      await storage.createAuditLog({
        tenantId,
        domainId: version!.domainId,
        action: "update",
        entityType: "pricing_version",
        entityId: version!.id,
        oldValue: existing,
        newValue: version,
      });
      
      res.json(version);
    } catch (error) {
      res.status(500).json({ error: "Failed to update pricing version" });
    }
  });

  app.delete("/api/pricing-versions/:id", async (req: Request, res: Response) => {
    try {
      const existing = await storage.getPricingVersion(req.params.id);
      if (!existing) return res.status(404).json({ error: "Version not found" });
      if (existing.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      await storage.deletePricingVersion(req.params.id);
      
      await storage.createAuditLog({
        tenantId,
        domainId: existing.domainId,
        action: "delete",
        entityType: "pricing_version",
        entityId: req.params.id,
        oldValue: existing,
      });
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete pricing version" });
    }
  });

  // ========== PRICING ITEMS ==========
  app.get("/api/pricing-items", async (req: Request, res: Response) => {
    try {
      const versionId = req.query.versionId as string;
      if (!versionId) return res.status(400).json({ error: "versionId required" });
      
      const version = await storage.getPricingVersion(versionId);
      if (!version) return res.status(404).json({ error: "Pricing version not found" });
      if (version.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      const items = await storage.getPricingItemsByVersion(versionId);
      res.json(items);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch pricing items" });
    }
  });

  app.post("/api/pricing-items", async (req: Request, res: Response) => {
    try {
      const data = insertPricingItemSchema.parse(req.body);
      
      const version = await storage.getPricingVersion(data.pricingVersionId);
      if (!version) return res.status(404).json({ error: "Pricing version not found" });
      if (version.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      const item = await storage.createPricingItem(data);
      
      await storage.createAuditLog({
        tenantId,
        domainId: version.domainId,
        action: "create",
        entityType: "pricing_item",
        entityId: item.id,
        newValue: { category: item.category, code: item.code },
      });
      
      res.status(201).json(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create pricing item" });
    }
  });

  app.patch("/api/pricing-items/:id", async (req: Request, res: Response) => {
    try {
      const existing = await storage.getPricingItem(req.params.id);
      if (!existing) return res.status(404).json({ error: "Item not found" });
      
      const version = await storage.getPricingVersion(existing.pricingVersionId);
      if (!version || version.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      const item = await storage.updatePricingItem(req.params.id, req.body);
      
      await storage.createAuditLog({
        tenantId,
        domainId: version.domainId,
        action: "update",
        entityType: "pricing_item",
        entityId: item!.id,
        oldValue: existing,
        newValue: item,
      });
      
      res.json(item);
    } catch (error) {
      res.status(500).json({ error: "Failed to update pricing item" });
    }
  });

  app.delete("/api/pricing-items/:id", async (req: Request, res: Response) => {
    try {
      const existing = await storage.getPricingItem(req.params.id);
      if (!existing) return res.status(404).json({ error: "Item not found" });
      
      const version = await storage.getPricingVersion(existing.pricingVersionId);
      if (!version || version.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      await storage.deletePricingItem(req.params.id);
      
      await storage.createAuditLog({
        tenantId,
        domainId: version.domainId,
        action: "delete",
        entityType: "pricing_item",
        entityId: req.params.id,
        oldValue: existing,
      });
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete pricing item" });
    }
  });

  // ========== QUOTE REQUESTS ==========
  // Alias /api/quotes to /api/quote-requests for frontend compatibility
  app.get("/api/quotes", async (req: Request, res: Response) => {
    try {
      const domainId = req.query.domainId as string | undefined;
      const requests = await storage.getQuoteRequestsByDomain(tenantId, domainId);
      res.json(requests);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch quote requests" });
    }
  });
  
  app.get("/api/quote-requests", async (req: Request, res: Response) => {
    try {
      const domainId = req.query.domainId as string | undefined;
      const requests = await storage.getQuoteRequestsByDomain(tenantId, domainId);
      res.json(requests);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch quote requests" });
    }
  });

  app.get("/api/quote-requests/:id", async (req: Request, res: Response) => {
    try {
      const request = await storage.getQuoteRequest(req.params.id);
      if (!request) return res.status(404).json({ error: "Quote request not found" });
      if (request.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      res.json(request);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch quote request" });
    }
  });

  app.post("/api/quote-requests", async (req: Request, res: Response) => {
    try {
      const data = insertQuoteRequestSchema.parse({ ...req.body, tenantId });
      const request = await storage.createQuoteRequest(data);
      
      await storage.createAuditLog({
        tenantId,
        domainId: request.domainId,
        action: "create",
        entityType: "quote_request",
        entityId: request.id,
        newValue: { source: request.source, status: request.status },
      });
      
      await storage.createOutboxEvent({
        tenantId,
        domainId: request.domainId,
        eventType: "quote.created",
        payloadJson: { quoteRequestId: request.id },
      });
      
      // Send email notification to domain owner
      try {
        const domain = await storage.getDomain(request.domainId);
        if (domain && domain.smtpHost && domain.smtpUser && domain.smtpPassword) {
          await sendNewQuoteNotification(domain, {
            clientName: request.clientName || undefined,
            clientEmail: request.clientEmail || undefined,
            clientPhone: request.clientPhone || undefined,
            summary: request.rawText || request.transcriptText || "Cerere nouă primită",
            quoteId: request.id,
          });
          console.log(`Email notification sent for new quote ${request.id} to domain ${domain.name}`);
        }
      } catch (emailError) {
        console.error("Failed to send email notification:", emailError);
        // Don't fail the request if email fails
      }
      
      res.status(201).json(request);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create quote request" });
    }
  });

  app.patch("/api/quote-requests/:id", async (req: Request, res: Response) => {
    try {
      const existing = await storage.getQuoteRequest(req.params.id);
      if (!existing) return res.status(404).json({ error: "Quote request not found" });
      if (existing.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      const request = await storage.updateQuoteRequest(req.params.id, req.body);
      
      await storage.createAuditLog({
        tenantId,
        domainId: request!.domainId,
        action: "update",
        entityType: "quote_request",
        entityId: request!.id,
        oldValue: { status: existing.status },
        newValue: { status: request!.status },
      });
      
      res.json(request);
    } catch (error) {
      res.status(500).json({ error: "Failed to update quote request" });
    }
  });

  // Alias for /api/quotes/:id/process
  app.post("/api/quotes/:id/process", async (req: Request, res: Response) => {
    try {
      const quoteRequest = await storage.getQuoteRequest(req.params.id);
      if (!quoteRequest) return res.status(404).json({ error: "Quote request not found" });
      if (quoteRequest.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      const domain = await storage.getDomain(quoteRequest.domainId);
      if (!domain) return res.status(404).json({ error: "Domain not found" });

      const knowledgeDocs = await storage.getKnowledgeDocumentsByDomain(tenantId, domain.id);
      const knowledgeContext = knowledgeDocs
        .filter(d => d.isActive && d.textExtracted)
        .map(d => `[${d.type}] ${d.textExtracted}`)
        .join("\n\n");

      const textToProcess = quoteRequest.transcriptText || quoteRequest.rawText || "";
      const extractionResult = await aiService.extractQuoteData(
        textToProcess,
        domain.aiSystemPrompt,
        domain.extractionSchemaJson || { requiredFields: [] },
        knowledgeContext
      );

      const newStatus = extractionResult.missingFields.length > 0 ? "missing_details" : "ready";
      
      await storage.updateQuoteRequest(req.params.id, {
        extractedJson: extractionResult.extractedData,
        missingFields: extractionResult.missingFields,
        status: newStatus,
        readinessForOffer: extractionResult.missingFields.length === 0,
      });

      const updated = await storage.getQuoteRequest(req.params.id);
      res.json(updated);
    } catch (error) {
      console.error("Error processing quote:", error);
      res.status(500).json({ error: "Failed to process quote request" });
    }
  });

  app.post("/api/quote-requests/:id/process", async (req: Request, res: Response) => {
    try {
      const quoteRequest = await storage.getQuoteRequest(req.params.id);
      if (!quoteRequest) return res.status(404).json({ error: "Quote request not found" });
      if (quoteRequest.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      const domain = await storage.getDomain(quoteRequest.domainId);
      if (!domain) return res.status(404).json({ error: "Domain not found" });

      const knowledgeDocs = await storage.getKnowledgeDocumentsByDomain(tenantId, domain.id);
      const knowledgeContext = knowledgeDocs
        .filter(d => d.isActive && d.textExtracted)
        .map(d => `[${d.type}] ${d.textExtracted}`)
        .join("\n\n");

      const textToProcess = quoteRequest.transcriptText || quoteRequest.rawText || "";
      const extractionResult = await aiService.extractQuoteData(
        textToProcess,
        domain.aiSystemPrompt,
        domain.extractionSchemaJson || { requiredFields: [] },
        knowledgeContext
      );

      const newStatus = extractionResult.missingFields.length > 0 ? "missing_details" : "ready";
      
      await storage.updateQuoteRequest(req.params.id, {
        extractedJson: extractionResult.extractedData,
        missingFields: extractionResult.missingFields,
        status: newStatus,
        readinessForOffer: extractionResult.missingFields.length === 0,
      });
      
      await storage.createAuditLog({
        tenantId,
        domainId: domain.id,
        action: "process",
        entityType: "quote_request",
        entityId: quoteRequest.id,
        oldValue: { status: quoteRequest.status },
        newValue: { status: newStatus, missingFields: extractionResult.missingFields },
      });

      if (extractionResult.missingFields.length > 0) {
        await storage.createOutboxEvent({
          tenantId,
          domainId: domain.id,
          eventType: "quote.missing_details",
          payloadJson: { 
            quoteRequestId: quoteRequest.id, 
            missingFields: extractionResult.missingFields 
          },
        });
      }

      const updated = await storage.getQuoteRequest(req.params.id);
      res.json(updated);
    } catch (error) {
      console.error("Error processing quote:", error);
      res.status(500).json({ error: "Failed to process quote request" });
    }
  });

  // Alias for /api/quotes/:id/generate-offer
  app.post("/api/quotes/:id/generate-offer", async (req: Request, res: Response) => {
    try {
      const quoteRequest = await storage.getQuoteRequest(req.params.id);
      if (!quoteRequest) return res.status(404).json({ error: "Quote request not found" });
      if (quoteRequest.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });

      const domain = await storage.getDomain(quoteRequest.domainId);
      if (!domain) return res.status(404).json({ error: "Domain not found" });

      const pricingVersion = await storage.getActivePricingVersion(tenantId, domain.id);
      if (!pricingVersion) return res.status(400).json({ error: "No active pricing version" });

      const pricingItems = await storage.getPricingItemsByVersion(pricingVersion.id);
      const extractedData = quoteRequest.extractedJson || {};
      
      const { lineItems, totalAmount } = pricingEngine.calculatePrice(extractedData, pricingItems, pricingVersion.rulesJson);

      const template = await storage.getDefaultTemplate(tenantId, domain.id);
      const offerHtml = templateEngine.render(template?.html || "", {
        clientName: quoteRequest.clientName || "Valued Customer",
        clientEmail: quoteRequest.clientEmail || "",
        lineItems,
        totalAmount: totalAmount.toFixed(2),
        validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString(),
        companyName: "Demo Company",
        ...extractedData,
      });

      const offer = await storage.createOffer({
        tenantId,
        domainId: domain.id,
        quoteRequestId: quoteRequest.id,
        pricingVersionId: pricingVersion.id,
        status: "pending_approval",
        editableHtml: offerHtml,
        totalAmount: totalAmount.toFixed(2),
        lineItemsJson: lineItems,
        clientEmail: quoteRequest.clientEmail,
        clientName: quoteRequest.clientName,
        validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });

      await storage.updateQuoteRequest(req.params.id, { status: "offer_generated" });
      res.json(offer);
    } catch (error) {
      console.error("Error generating offer:", error);
      res.status(500).json({ error: "Failed to generate offer" });
    }
  });

  app.post("/api/quote-requests/:id/generate-offer", async (req: Request, res: Response) => {
    try {
      const quoteRequest = await storage.getQuoteRequest(req.params.id);
      if (!quoteRequest) return res.status(404).json({ error: "Quote request not found" });
      if (quoteRequest.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });

      const domain = await storage.getDomain(quoteRequest.domainId);
      if (!domain) return res.status(404).json({ error: "Domain not found" });

      const pricingVersion = await storage.getActivePricingVersion(tenantId, domain.id);
      if (!pricingVersion) return res.status(400).json({ error: "No active pricing version" });

      const pricingItems = await storage.getPricingItemsByVersion(pricingVersion.id);
      const extractedData = quoteRequest.extractedJson || {};
      
      const { lineItems, totalAmount } = pricingEngine.calculatePrice(extractedData, pricingItems, pricingVersion.rulesJson);

      const template = await storage.getDefaultTemplate(tenantId, domain.id);
      const offerHtml = templateEngine.render(template?.html || "", {
        clientName: quoteRequest.clientName || "Valued Customer",
        clientEmail: quoteRequest.clientEmail || "",
        lineItems,
        totalAmount: totalAmount.toFixed(2),
        validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString(),
        companyName: "Demo Company",
        ...extractedData,
      });

      const offer = await storage.createOffer({
        tenantId,
        domainId: domain.id,
        quoteRequestId: quoteRequest.id,
        pricingVersionId: pricingVersion.id,
        status: "pending_approval",
        editableHtml: offerHtml,
        totalAmount: totalAmount.toFixed(2),
        lineItemsJson: lineItems,
        clientEmail: quoteRequest.clientEmail,
        clientName: quoteRequest.clientName,
        validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });

      await storage.updateQuoteRequest(req.params.id, { status: "offer_generated" });
      
      await storage.createAuditLog({
        tenantId,
        domainId: domain.id,
        action: "generate_offer",
        entityType: "quote_request",
        entityId: quoteRequest.id,
        oldValue: { status: quoteRequest.status },
        newValue: { status: "offer_generated", offerId: offer.id },
      });
      
      await storage.createAuditLog({
        tenantId,
        domainId: domain.id,
        action: "create",
        entityType: "offer",
        entityId: offer.id,
        newValue: { status: offer.status, totalAmount: offer.totalAmount },
      });

      await storage.createOutboxEvent({
        tenantId,
        domainId: domain.id,
        eventType: "offer.pending_approval",
        payloadJson: { offerId: offer.id, quoteRequestId: quoteRequest.id },
      });

      res.status(201).json(offer);
    } catch (error) {
      console.error("Error generating offer:", error);
      res.status(500).json({ error: "Failed to generate offer" });
    }
  });

  // ========== OFFERS ==========
  app.get("/api/offers", async (req: Request, res: Response) => {
    try {
      const domainId = req.query.domainId as string | undefined;
      const offers = await storage.getOffersByDomain(tenantId, domainId);
      res.json(offers);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch offers" });
    }
  });

  app.get("/api/offers/:id", async (req: Request, res: Response) => {
    try {
      const offer = await storage.getOffer(req.params.id);
      if (!offer) return res.status(404).json({ error: "Offer not found" });
      if (offer.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      res.json(offer);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch offer" });
    }
  });

  app.post("/api/offers", async (req: Request, res: Response) => {
    try {
      const data = insertOfferSchema.parse({ ...req.body, tenantId });
      const offer = await storage.createOffer(data);
      
      await storage.createAuditLog({
        tenantId,
        domainId: offer.domainId,
        action: "create",
        entityType: "offer",
        entityId: offer.id,
        newValue: { status: offer.status, totalAmount: offer.totalAmount },
      });
      
      res.status(201).json(offer);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create offer" });
    }
  });

  app.patch("/api/offers/:id", async (req: Request, res: Response) => {
    try {
      const existing = await storage.getOffer(req.params.id);
      if (!existing) return res.status(404).json({ error: "Offer not found" });
      if (existing.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      const offer = await storage.updateOffer(req.params.id, req.body);
      
      await storage.createAuditLog({
        tenantId,
        domainId: offer!.domainId,
        action: "update",
        entityType: "offer",
        entityId: offer!.id,
        oldValue: { status: existing.status },
        newValue: { status: offer!.status },
      });
      
      res.json(offer);
    } catch (error) {
      res.status(500).json({ error: "Failed to update offer" });
    }
  });

  app.post("/api/offers/:id/approve", async (req: Request, res: Response) => {
    try {
      const existing = await storage.getOffer(req.params.id);
      if (!existing) return res.status(404).json({ error: "Offer not found" });
      if (existing.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      const offer = await storage.updateOffer(req.params.id, {
        status: "approved",
        approvedAt: new Date(),
        approvedBy: "operator",
      });

      await storage.createOutboxEvent({
        tenantId,
        domainId: offer.domainId,
        eventType: "offer.approved",
        payloadJson: { offerId: offer.id },
      });

      await storage.createAuditLog({
        tenantId,
        domainId: offer.domainId,
        action: "approve",
        entityType: "offer",
        entityId: offer.id,
        newValue: { status: "approved" },
      });

      res.json(offer);
    } catch (error) {
      res.status(500).json({ error: "Failed to approve offer" });
    }
  });

  app.post("/api/offers/:id/reject", async (req: Request, res: Response) => {
    try {
      const existing = await storage.getOffer(req.params.id);
      if (!existing) return res.status(404).json({ error: "Offer not found" });
      if (existing.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      const offer = await storage.updateOffer(req.params.id, {
        status: "rejected",
      });

      await storage.createAuditLog({
        tenantId,
        domainId: offer!.domainId,
        action: "reject",
        entityType: "offer",
        entityId: offer!.id,
        newValue: { status: "rejected" },
      });

      res.json(offer);
    } catch (error) {
      res.status(500).json({ error: "Failed to reject offer" });
    }
  });

  app.post("/api/offers/:id/send", async (req: Request, res: Response) => {
    try {
      const existing = await storage.getOffer(req.params.id);
      if (!existing) return res.status(404).json({ error: "Offer not found" });
      if (existing.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      const offer = await storage.updateOffer(req.params.id, {
        status: "sent",
        sentAt: new Date(),
      });

      await storage.createOutboxEvent({
        tenantId,
        domainId: offer!.domainId,
        eventType: "offer.sent",
        payloadJson: { offerId: offer!.id, clientEmail: offer!.clientEmail },
      });
      
      await storage.createAuditLog({
        tenantId,
        domainId: offer!.domainId,
        action: "send",
        entityType: "offer",
        entityId: offer!.id,
        newValue: { status: "sent" },
      });

      res.json(offer);
    } catch (error) {
      res.status(500).json({ error: "Failed to send offer" });
    }
  });

  // ========== TEMPLATES ==========
  app.get("/api/templates", async (req: Request, res: Response) => {
    try {
      const domainId = req.query.domainId as string;
      if (!domainId) return res.status(400).json({ error: "domainId required" });
      const templates = await storage.getTemplatesByDomain(tenantId, domainId);
      res.json(templates);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch templates" });
    }
  });

  app.post("/api/templates", async (req: Request, res: Response) => {
    try {
      const data = insertTemplateSchema.parse({ ...req.body, tenantId });
      const template = await storage.createTemplate(data);
      
      await storage.createAuditLog({
        tenantId,
        domainId: template.domainId,
        action: "create",
        entityType: "template",
        entityId: template.id,
        newValue: { name: template.name, type: template.type },
      });
      
      res.status(201).json(template);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create template" });
    }
  });

  app.patch("/api/templates/:id", async (req: Request, res: Response) => {
    try {
      const existing = await storage.getTemplate(req.params.id);
      if (!existing) return res.status(404).json({ error: "Template not found" });
      if (existing.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      const template = await storage.updateTemplate(req.params.id, req.body);
      
      await storage.createAuditLog({
        tenantId,
        domainId: template!.domainId,
        action: "update",
        entityType: "template",
        entityId: template!.id,
        oldValue: existing,
        newValue: template,
      });
      
      res.json(template);
    } catch (error) {
      res.status(500).json({ error: "Failed to update template" });
    }
  });

  app.delete("/api/templates/:id", async (req: Request, res: Response) => {
    try {
      const existing = await storage.getTemplate(req.params.id);
      if (!existing) return res.status(404).json({ error: "Template not found" });
      if (existing.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      await storage.deleteTemplate(req.params.id);
      
      await storage.createAuditLog({
        tenantId,
        domainId: existing.domainId,
        action: "delete",
        entityType: "template",
        entityId: req.params.id,
        oldValue: existing,
      });
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete template" });
    }
  });

  // ========== OUTBOX EVENTS ==========
  app.get("/api/outbox-events", async (req: Request, res: Response) => {
    try {
      const events = await storage.getOutboxEvents(tenantId);
      res.json(events);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch outbox events" });
    }
  });

  // ========== AUDIT LOGS ==========
  app.get("/api/audit-logs", async (req: Request, res: Response) => {
    try {
      const logs = await storage.getAuditLogs(tenantId);
      res.json(logs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch audit logs" });
    }
  });

  // ========== DASHBOARD STATS ==========
  app.get("/api/dashboard/stats", async (req: Request, res: Response) => {
    try {
      const [quotes, offers, domains] = await Promise.all([
        storage.getQuoteRequestsByDomain(tenantId),
        storage.getOffersByDomain(tenantId),
        storage.getDomainsByTenant(tenantId),
      ]);

      const pendingOffers = offers.filter(o => o.status === "pending_approval").length;
      const newQuotes = quotes.filter(q => q.status === "new").length;
      const approvedOffers = offers.filter(o => o.status === "approved" || o.status === "sent");
      const totalRevenue = approvedOffers.reduce((sum, o) => sum + parseFloat(o.totalAmount || "0"), 0);

      res.json({
        totalQuotes: quotes.length,
        newQuotes,
        pendingOffers,
        approvedOffers: approvedOffers.length,
        totalRevenue,
        activeDomains: domains.filter(d => d.isActive).length,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch dashboard stats" });
    }
  });

  // ========== WIDGET SUBMIT QUOTE ENDPOINT ==========
  app.post("/api/widget/submit-quote", async (req: Request, res: Response) => {
    try {
      const { domainId, transcriptText, clientName, clientEmail, clientPhone } = req.body;
      
      const domain = await storage.getDomain(domainId);
      if (!domain) return res.status(404).json({ error: "Domain not found" });
      if (domain.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });

      const quoteRequest = await storage.createQuoteRequest({
        tenantId,
        domainId,
        source: "widget",
        status: "new",
        transcriptText,
        clientName,
        clientEmail,
        clientPhone,
      });
      
      await storage.createAuditLog({
        tenantId,
        domainId,
        action: "create",
        entityType: "quote_request",
        entityId: quoteRequest.id,
        newValue: { source: "widget", clientName, clientEmail },
      });

      await storage.createOutboxEvent({
        tenantId,
        domainId,
        eventType: "quote.created",
        payloadJson: { quoteRequestId: quoteRequest.id, source: "widget" },
      });

      res.status(201).json({ success: true, quoteRequestId: quoteRequest.id });
    } catch (error) {
      console.error("Submit quote error:", error);
      res.status(500).json({ error: "Failed to submit quote request" });
    }
  });

  // ========== CONVERSATIONS ==========
  app.get("/api/conversations", async (req: Request, res: Response) => {
    try {
      const domainId = req.query.domainId as string;
      if (!domainId) return res.status(400).json({ error: "domainId required" });
      const convs = await storage.getConversationsByDomain(tenantId, domainId);
      res.json(convs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch conversations" });
    }
  });

  app.get("/api/conversations/:id/messages", async (req: Request, res: Response) => {
    try {
      const conversation = await storage.getConversation(parseInt(req.params.id));
      if (!conversation) return res.status(404).json({ error: "Conversation not found" });
      if (conversation.tenantId !== tenantId) return res.status(403).json({ error: "Access denied" });
      
      const messages = await storage.getMessagesByConversation(parseInt(req.params.id));
      res.json(messages);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch messages" });
    }
  });

  // ========== WIDGET ENDPOINTS ==========
  
  // CORS already applied at top of registerRoutes for /api/widget

  // Serve widget.js - inline script for guaranteed availability
  app.get("/widget.js", (_req: Request, res: Response) => {
    res.setHeader("Content-Type", "application/javascript; charset=utf-8");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.send(widgetScript);
  });

  // Widget chat endpoint - v2
  app.post("/api/widget/chat", async (req: Request, res: Response) => {
    try {
      const { domainId, message, history, sessionId } = req.body;
      
      if (!domainId || !message) {
        return res.status(400).json({ error: "domainId and message are required" });
      }

      const domain = await storage.getDomain(domainId);
      if (!domain) {
        return res.status(404).json({ error: "Domain not found" });
      }

      const knowledgeDocs = await storage.getKnowledgeDocumentsByDomain(domain.tenantId, domainId);
      const knowledgeContext = knowledgeDocs
        .filter(d => d.isActive && d.textExtracted)
        .map(d => `[${d.type}] ${d.textExtracted}`)
        .join("\n\n");

      const systemPrompt = domain.aiSystemPrompt || `Ești un asistent virtual pentru ${domain.companyName || domain.name}. Ajută clienții cu întrebările lor într-un mod profesional și prietenos. Răspunde în limba română.`;

      const response = await aiService.chat(
        message,
        systemPrompt,
        knowledgeContext
      );

      // Create or update quote request for this session (upsert by sessionId)
      const currentSessionId = sessionId || `widget-${Date.now()}`;
      const fullTranscript = (history || []).map((h: any) => `${h.role}: ${h.content}`).join("\n") + `\nuser: ${message}\nassistant: ${response}`;
      
      // Find existing quote request for this session or create new one
      let quoteId: string | null = null;
      try {
        // Search for existing quote request with this sessionId
        const existingQuotes = await storage.getQuoteRequestsByDomain(domain.tenantId, domainId);
        const existingQuote = existingQuotes.find(q => 
          q.rawText?.includes(`Session: ${currentSessionId}`) && q.source === "widget"
        );
        
        if (existingQuote) {
          // Update existing quote request with new transcript
          await storage.updateQuoteRequest(existingQuote.id, {
            rawText: `Session: ${currentSessionId}\n\n${fullTranscript}`,
            transcriptText: fullTranscript,
          });
          quoteId = existingQuote.id;
        } else {
          // Create new quote request for this session
          const quoteData = {
            tenantId: domain.tenantId,
            domainId: domainId,
            source: "widget" as const,
            status: "new" as const,
            rawText: `Session: ${currentSessionId}\n\n${fullTranscript}`,
            transcriptText: fullTranscript,
            extractedJson: {},
            missingFields: [],
            readinessForOffer: false
          };
          const newQuote = await storage.createQuoteRequest(quoteData);
          quoteId = newQuote?.id || null;
        }
      } catch (quoteError: any) {
        console.error("Quote creation/update error:", quoteError?.message);
      }

      res.json({ response, sessionId: currentSessionId });
    } catch (error) {
      console.error("Widget chat error:", error);
      res.status(500).json({ error: "Failed to process message" });
    }
  });

  // Widget voice config endpoint - returns Gemini Live API config for direct browser connection
  app.get("/api/widget/voice-config", async (req: Request, res: Response) => {
    try {
      const domainId = req.query.domainId as string;
      
      if (!domainId) {
        return res.status(400).json({ error: "domainId is required" });
      }

      const domain = await storage.getDomain(domainId);
      if (!domain) {
        return res.status(404).json({ error: "Domain not found" });
      }

      const knowledgeDocs = await storage.getKnowledgeDocumentsByDomain(domain.tenantId, domainId);
      const knowledgeContext = knowledgeDocs
        .filter(d => d.isActive && d.textExtracted)
        .map(d => `[${d.type}] ${d.textExtracted}`)
        .join("\n\n");

      const systemPrompt = `${domain.aiSystemPrompt || "Ești un asistent vocal pentru servicii. Ajuți clienții cu informații și cereri de ofertă."}

CONTEXT DIN BAZA DE CUNOȘTINȚE:
${knowledgeContext || "Nu există informații suplimentare disponibile."}

INSTRUCȚIUNI CRITICE:
- IMPORTANT: Tu TREBUIE să începi conversația! La primul mesaj, salută clientul și întreabă "Bună ziua! Cu ce vă pot ajuta?"
- Răspunzi DOAR în limba română
- Fii prietenos și profesionist
- Oferă informații clare și concise
- Dacă nu știi ceva, îndrumă clientul să contacteze compania direct
- Vorbește natural, cu propoziții scurte, potrivite pentru voce`;

      // Return API key and config for direct Gemini Live connection
      res.json({
        apiKey: process.env.GOOGLE_API_KEY,
        model: "models/gemini-2.5-flash-native-audio-latest",
        systemPrompt,
        voiceName: "Aoede"
      });
    } catch (error) {
      console.error("Voice config error:", error);
      res.status(500).json({ error: "Failed to get voice config" });
    }
  });

  // Widget voice endpoint
  app.post("/api/widget/voice", upload.single("audio"), async (req: Request, res: Response) => {
    try {
      const domainId = req.body.domainId;
      
      if (!domainId) {
        return res.status(400).json({ error: "domainId is required" });
      }

      const domain = await storage.getDomain(domainId);
      if (!domain) {
        return res.status(404).json({ error: "Domain not found" });
      }

      const audioFile = req.file;
      if (!audioFile) {
        return res.status(400).json({ error: "No audio file provided" });
      }

      console.log("[Voice] Processing audio:", audioFile.mimetype, audioFile.size, "bytes");

      // Transcribe audio using AI
      let transcript: string;
      try {
        transcript = await aiService.transcribeAudio(audioFile.buffer, audioFile.mimetype);
        console.log("[Voice] Transcription:", transcript);
      } catch (transcribeError) {
        console.error("[Voice] Transcription failed:", transcribeError);
        return res.json({
          transcript: "",
          response: "Ne pare rău, nu am putut înțelege mesajul vocal. Vă rugăm să încercați din nou sau să folosiți chat-ul text."
        });
      }

      // Get knowledge context and generate AI response
      const knowledgeDocs = await storage.getKnowledgeDocumentsByDomain(domain.tenantId, domain.id);
      const knowledgeContext = knowledgeDocs
        .filter(d => d.isActive && d.textExtracted)
        .map(d => `[${d.type}] ${d.textExtracted}`)
        .join("\n\n");

      const aiResponse = await aiService.chat(
        transcript,
        domain.aiSystemPrompt || "Ești un asistent virtual prietenos care ajută clienții.",
        knowledgeContext
      );

      res.json({ 
        transcript,
        response: aiResponse
      });
    } catch (error) {
      console.error("Widget voice error:", error);
      res.status(500).json({ error: "Failed to process voice message" });
    }
  });

  // ========== WEBSOCKET FOR REAL-TIME ==========
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", (ws: WebSocket, req) => {
    const url = new URL(req.url || "", `http://${req.headers.host}`);
    const domainId = url.searchParams.get("domainId");
    const sessionId = url.searchParams.get("sessionId") || crypto.randomUUID();

    ws.on("message", async (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        if (message.type === "chat") {
          const domain = await storage.getDomain(domainId || "");
          if (!domain) {
            ws.send(JSON.stringify({ type: "error", error: "Domain not found" }));
            return;
          }
          
          if (domain.tenantId !== tenantId) {
            ws.send(JSON.stringify({ type: "error", error: "Access denied" }));
            return;
          }

          const knowledgeDocs = await storage.getKnowledgeDocumentsByDomain(tenantId, domain.id);
          const knowledgeContext = knowledgeDocs
            .filter(d => d.isActive && d.textExtracted)
            .map(d => `[${d.type}] ${d.textExtracted}`)
            .join("\n\n");

          const response = await aiService.chat(
            message.content,
            domain.aiSystemPrompt,
            knowledgeContext
          );

          ws.send(JSON.stringify({ 
            type: "chat_response", 
            content: response,
            sessionId 
          }));
        }
      } catch (error) {
        console.error("WebSocket error:", error);
        ws.send(JSON.stringify({ type: "error", error: "Failed to process message" }));
      }
    });

    ws.send(JSON.stringify({ type: "connected", sessionId }));
  });

  // ========== WEBSOCKET FOR GEMINI LIVE VOICE ==========
  const voiceWss = new WebSocketServer({ server: httpServer, path: "/ws/voice" });

  console.log("[Voice] WebSocket server initialized on /ws/voice");
  
  voiceWss.on("connection", async (ws: WebSocket, req) => {
    console.log("[Voice] ========== NEW CONNECTION ==========");
    console.log("[Voice] URL:", req.url);
    console.log("[Voice] Headers:", JSON.stringify(req.headers));
    
    const url = new URL(req.url || "", `http://${req.headers.host}`);
    const domainId = url.searchParams.get("domainId");
    const sessionId = url.searchParams.get("sessionId") || crypto.randomUUID();

    console.log("[Voice] Parsed domainId:", domainId, "sessionId:", sessionId);

    if (!domainId) {
      ws.send(JSON.stringify({ type: "error", message: "domainId required" }));
      ws.close();
      return;
    }

    const domain = await storage.getDomain(domainId);
    if (!domain) {
      ws.send(JSON.stringify({ type: "error", message: "Domain not found" }));
      ws.close();
      return;
    }

    const knowledgeDocs = await storage.getKnowledgeDocumentsByDomain(domain.tenantId, domain.id);
    const knowledgeContext = knowledgeDocs
      .filter(d => d.isActive && d.textExtracted)
      .map(d => `[${d.type}] ${d.textExtracted}`)
      .join("\n\n");

    const systemPrompt = `${domain.aiSystemPrompt || "Ești un asistent vocal pentru servicii. Ajuți clienții cu informații și cereri de ofertă."}

CONTEXT DIN BAZA DE CUNOȘTINȚE:
${knowledgeContext || "Nu există informații suplimentare disponibile."}

INSTRUCȚIUNI:
- Răspunzi DOAR în limba română
- Fii prietenos și profesionist
- Oferă informații clare și concise
- Dacă nu știi ceva, îndrumă clientul să contacteze compania direct`;

    createGeminiLiveProxy(ws, sessionId, systemPrompt);
  });

  return httpServer;
}
