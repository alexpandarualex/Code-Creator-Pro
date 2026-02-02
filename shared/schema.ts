import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, jsonb, pgEnum, serial, decimal } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enums
export const documentTypeEnum = pgEnum("document_type", ["pricing", "rules", "faq", "internal_process"]);
export const quoteSourceEnum = pgEnum("quote_source", ["email", "widget"]);
export const quoteStatusEnum = pgEnum("quote_status", ["new", "processing", "missing_details", "ready", "offer_generated"]);
export const offerStatusEnum = pgEnum("offer_status", ["draft", "pending_approval", "approved", "sent", "rejected"]);
export const eventStatusEnum = pgEnum("event_status", ["pending", "processing", "sent", "failed"]);
export const userRoleEnum = pgEnum("user_role", ["super_admin", "admin", "operator", "viewer"]);

// Users table - domain owners and operators
export const users = pgTable("users", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name"),
  role: userRoleEnum("role").default("operator").notNull(),
  tenantId: varchar("tenant_id", { length: 36 }).references(() => tenants.id, { onDelete: "cascade" }),
  domainId: varchar("domain_id", { length: 36 }).references(() => domains.id, { onDelete: "cascade" }),
  isActive: boolean("is_active").default(true).notNull(),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Tenants table
export const tenants = pgTable("tenants", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  settingsJson: jsonb("settings_json").default({}).$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Domains table - each tenant can have multiple domains (e.g., tende.ro, avocat-bucuresti.ro)
export const domains = pgTable("domains", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id", { length: 36 }).notNull().references(() => tenants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(), // e.g., "tende.ro", "avocat-bucuresti.ro"
  description: text("description"),
  aiSystemPrompt: text("ai_system_prompt").notNull(),
  extractionSchemaJson: jsonb("extraction_schema_json").notNull().$type<{
    requiredFields: Array<{
      name: string;
      type: string;
      label: string;
      description?: string;
      required: boolean;
    }>;
  }>(),
  offerRequirementsJson: jsonb("offer_requirements_json").default({}).$type<Record<string, unknown>>(),
  pricingLogicType: text("pricing_logic_type").default("standard"),
  isActive: boolean("is_active").default(true).notNull(),
  // SMTP Configuration for email notifications
  smtpHost: text("smtp_host"),
  smtpPort: integer("smtp_port").default(587),
  smtpUser: text("smtp_user"),
  smtpPassword: text("smtp_password"),
  smtpSecure: boolean("smtp_secure").default(false),
  notificationEmail: text("notification_email"),
  // Branding
  companyName: text("company_name"),
  companyLogo: text("company_logo"),
  primaryColor: text("primary_color").default("#3b82f6"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Knowledge Documents table
export const knowledgeDocuments = pgTable("knowledge_documents", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id", { length: 36 }).notNull().references(() => tenants.id, { onDelete: "cascade" }),
  domainId: varchar("domain_id", { length: 36 }).notNull().references(() => domains.id, { onDelete: "cascade" }),
  type: documentTypeEnum("type").notNull(),
  filename: text("filename").notNull(),
  storageUrl: text("storage_url").notNull(),
  textExtracted: text("text_extracted"),
  version: integer("version").default(1).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Pricing Versions table
export const pricingVersions = pgTable("pricing_versions", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id", { length: 36 }).notNull().references(() => tenants.id, { onDelete: "cascade" }),
  domainId: varchar("domain_id", { length: 36 }).notNull().references(() => domains.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  isActive: boolean("is_active").default(false).notNull(),
  rulesJson: jsonb("rules_json").default({}).$type<{
    discountRules?: Array<{ condition: string; discount: number }>;
    minimumOrder?: number;
    taxRate?: number;
  }>(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Pricing Items table
export const pricingItems = pgTable("pricing_items", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  pricingVersionId: varchar("pricing_version_id", { length: 36 }).notNull().references(() => pricingVersions.id, { onDelete: "cascade" }),
  sku: text("sku").notNull(),
  name: text("name").notNull(),
  unit: text("unit").notNull(),
  baseCost: decimal("base_cost", { precision: 12, scale: 2 }).notNull(),
  laborCost: decimal("labor_cost", { precision: 12, scale: 2 }).default("0"),
  markupPct: decimal("markup_pct", { precision: 5, scale: 2 }).default("0"),
  marginPct: decimal("margin_pct", { precision: 5, scale: 2 }).default("0"),
  metadataJson: jsonb("metadata_json").default({}).$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Quote Requests table
export const quoteRequests = pgTable("quote_requests", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id", { length: 36 }).notNull().references(() => tenants.id, { onDelete: "cascade" }),
  domainId: varchar("domain_id", { length: 36 }).notNull().references(() => domains.id, { onDelete: "cascade" }),
  source: quoteSourceEnum("source").notNull(),
  status: quoteStatusEnum("status").default("new").notNull(),
  rawText: text("raw_text"),
  transcriptText: text("transcript_text"),
  extractedJson: jsonb("extracted_json").default({}).$type<Record<string, unknown>>(),
  missingFields: jsonb("missing_fields").default([]).$type<string[]>(),
  clientEmail: text("client_email"),
  clientName: text("client_name"),
  clientPhone: text("client_phone"),
  emailThreadId: text("email_thread_id"),
  readinessForOffer: boolean("readiness_for_offer").default(false),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Offers table
export const offers = pgTable("offers", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id", { length: 36 }).notNull().references(() => tenants.id, { onDelete: "cascade" }),
  domainId: varchar("domain_id", { length: 36 }).notNull().references(() => domains.id, { onDelete: "cascade" }),
  quoteRequestId: varchar("quote_request_id", { length: 36 }).references(() => quoteRequests.id),
  pricingVersionId: varchar("pricing_version_id", { length: 36 }).references(() => pricingVersions.id),
  status: offerStatusEnum("status").default("draft").notNull(),
  editableHtml: text("editable_html"),
  pdfUrl: text("pdf_url"),
  totalAmount: decimal("total_amount", { precision: 12, scale: 2 }),
  lineItemsJson: jsonb("line_items_json").default([]).$type<Array<{
    sku: string;
    name: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }>>(),
  clientEmail: text("client_email"),
  clientName: text("client_name"),
  validUntil: timestamp("valid_until"),
  approvedBy: varchar("approved_by", { length: 36 }),
  approvedAt: timestamp("approved_at"),
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Templates table
export const templates = pgTable("templates", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id", { length: 36 }).notNull().references(() => tenants.id, { onDelete: "cascade" }),
  domainId: varchar("domain_id", { length: 36 }).notNull().references(() => domains.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  html: text("html").notNull(),
  placeholdersJson: jsonb("placeholders_json").default([]).$type<string[]>(),
  isDefault: boolean("is_default").default(false),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Outbox Events table for n8n integration
export const outboxEvents = pgTable("outbox_events", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id", { length: 36 }).notNull().references(() => tenants.id, { onDelete: "cascade" }),
  domainId: varchar("domain_id", { length: 36 }).notNull().references(() => domains.id, { onDelete: "cascade" }),
  eventType: text("event_type").notNull(),
  payloadJson: jsonb("payload_json").default({}).$type<Record<string, unknown>>(),
  status: eventStatusEnum("status").default("pending").notNull(),
  processedAt: timestamp("processed_at"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Audit Logs table
export const auditLogs = pgTable("audit_logs", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id", { length: 36 }).notNull(),
  domainId: varchar("domain_id", { length: 36 }),
  userId: varchar("user_id", { length: 36 }),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: varchar("entity_id", { length: 36 }),
  oldValue: jsonb("old_value").$type<Record<string, unknown>>(),
  newValue: jsonb("new_value").$type<Record<string, unknown>>(),
  ipAddress: text("ip_address"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Conversations for widget chat
export const conversations = pgTable("conversations", {
  id: serial("id").primaryKey(),
  tenantId: varchar("tenant_id", { length: 36 }).references(() => tenants.id, { onDelete: "cascade" }),
  domainId: varchar("domain_id", { length: 36 }).references(() => domains.id, { onDelete: "cascade" }),
  quoteRequestId: varchar("quote_request_id", { length: 36 }).references(() => quoteRequests.id),
  title: text("title").notNull(),
  sessionId: text("session_id"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Messages for chat
export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Relations
export const tenantsRelations = relations(tenants, ({ many }) => ({
  domains: many(domains),
  users: many(users),
}));

export const usersRelations = relations(users, ({ one }) => ({
  tenant: one(tenants, { fields: [users.tenantId], references: [tenants.id] }),
  domain: one(domains, { fields: [users.domainId], references: [domains.id] }),
}));

export const domainsRelations = relations(domains, ({ one, many }) => ({
  tenant: one(tenants, { fields: [domains.tenantId], references: [tenants.id] }),
  users: many(users),
  knowledgeDocuments: many(knowledgeDocuments),
  pricingVersions: many(pricingVersions),
  quoteRequests: many(quoteRequests),
  offers: many(offers),
  templates: many(templates),
}));

export const pricingVersionsRelations = relations(pricingVersions, ({ one, many }) => ({
  domain: one(domains, { fields: [pricingVersions.domainId], references: [domains.id] }),
  items: many(pricingItems),
}));

export const pricingItemsRelations = relations(pricingItems, ({ one }) => ({
  pricingVersion: one(pricingVersions, { fields: [pricingItems.pricingVersionId], references: [pricingVersions.id] }),
}));

export const quoteRequestsRelations = relations(quoteRequests, ({ one, many }) => ({
  domain: one(domains, { fields: [quoteRequests.domainId], references: [domains.id] }),
  offers: many(offers),
}));

export const offersRelations = relations(offers, ({ one }) => ({
  domain: one(domains, { fields: [offers.domainId], references: [domains.id] }),
  quoteRequest: one(quoteRequests, { fields: [offers.quoteRequestId], references: [quoteRequests.id] }),
  pricingVersion: one(pricingVersions, { fields: [offers.pricingVersionId], references: [pricingVersions.id] }),
}));

// Insert Schemas
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true, lastLoginAt: true });
export const insertTenantSchema = createInsertSchema(tenants).omit({ id: true, createdAt: true, updatedAt: true });
export const insertDomainSchema = createInsertSchema(domains).omit({ id: true, createdAt: true, updatedAt: true });
export const insertKnowledgeDocumentSchema = createInsertSchema(knowledgeDocuments).omit({ id: true, createdAt: true });
export const insertPricingVersionSchema = createInsertSchema(pricingVersions).omit({ id: true, createdAt: true });
export const insertPricingItemSchema = createInsertSchema(pricingItems).omit({ id: true, createdAt: true });
export const insertQuoteRequestSchema = createInsertSchema(quoteRequests).omit({ id: true, createdAt: true, updatedAt: true });
export const insertOfferSchema = createInsertSchema(offers).omit({ id: true, createdAt: true, updatedAt: true });
export const insertTemplateSchema = createInsertSchema(templates).omit({ id: true, createdAt: true, updatedAt: true });
export const insertOutboxEventSchema = createInsertSchema(outboxEvents).omit({ id: true, createdAt: true });
export const insertAuditLogSchema = createInsertSchema(auditLogs).omit({ id: true, createdAt: true });
export const insertConversationSchema = createInsertSchema(conversations).omit({ id: true, createdAt: true });
export const insertMessageSchema = createInsertSchema(messages).omit({ id: true, createdAt: true });

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Tenant = typeof tenants.$inferSelect;
export type InsertTenant = z.infer<typeof insertTenantSchema>;
export type Domain = typeof domains.$inferSelect;
export type InsertDomain = z.infer<typeof insertDomainSchema>;
export type KnowledgeDocument = typeof knowledgeDocuments.$inferSelect;
export type InsertKnowledgeDocument = z.infer<typeof insertKnowledgeDocumentSchema>;
export type PricingVersion = typeof pricingVersions.$inferSelect;
export type InsertPricingVersion = z.infer<typeof insertPricingVersionSchema>;
export type PricingItem = typeof pricingItems.$inferSelect;
export type InsertPricingItem = z.infer<typeof insertPricingItemSchema>;
export type QuoteRequest = typeof quoteRequests.$inferSelect;
export type InsertQuoteRequest = z.infer<typeof insertQuoteRequestSchema>;
export type Offer = typeof offers.$inferSelect;
export type InsertOffer = z.infer<typeof insertOfferSchema>;
export type Template = typeof templates.$inferSelect;
export type InsertTemplate = z.infer<typeof insertTemplateSchema>;
export type OutboxEvent = typeof outboxEvents.$inferSelect;
export type InsertOutboxEvent = z.infer<typeof insertOutboxEventSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type Conversation = typeof conversations.$inferSelect;
export type InsertConversation = z.infer<typeof insertConversationSchema>;
export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
