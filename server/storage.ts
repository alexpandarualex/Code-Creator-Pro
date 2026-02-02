import { db } from "./db";
import { eq, and, desc } from "drizzle-orm";
import { randomUUID } from "crypto";
import {
  users,
  tenants,
  domains,
  knowledgeDocuments,
  pricingVersions,
  pricingItems,
  quoteRequests,
  offers,
  templates,
  outboxEvents,
  auditLogs,
  conversations,
  messages,
  type User,
  type InsertUser,
  type Tenant,
  type InsertTenant,
  type Domain,
  type InsertDomain,
  type KnowledgeDocument,
  type InsertKnowledgeDocument,
  type PricingVersion,
  type InsertPricingVersion,
  type PricingItem,
  type InsertPricingItem,
  type QuoteRequest,
  type InsertQuoteRequest,
  type Offer,
  type InsertOffer,
  type Template,
  type InsertTemplate,
  type OutboxEvent,
  type InsertOutboxEvent,
  type AuditLog,
  type InsertAuditLog,
  type Conversation,
  type InsertConversation,
  type Message,
  type InsertMessage,
} from "@shared/schema";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUsers(tenantId: string): Promise<User[]>;
  getUsersByDomain(domainId: string): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, data: Partial<InsertUser>): Promise<User | undefined>;
  updateUserLastLogin(id: string): Promise<void>;

  // Tenants
  getTenant(id: string): Promise<Tenant | undefined>;
  getTenants(): Promise<Tenant[]>;
  createTenant(tenant: InsertTenant): Promise<Tenant>;
  updateTenant(id: string, data: Partial<InsertTenant>): Promise<Tenant | undefined>;

  // Domains
  getDomain(id: string): Promise<Domain | undefined>;
  getDomainBySlug(slug: string): Promise<Domain | undefined>;
  getDomainsByTenant(tenantId: string): Promise<Domain[]>;
  createDomain(domain: InsertDomain): Promise<Domain>;
  updateDomain(id: string, data: Partial<InsertDomain>): Promise<Domain | undefined>;
  deleteDomain(id: string): Promise<boolean>;

  // Knowledge Documents
  getKnowledgeDocument(id: string): Promise<KnowledgeDocument | undefined>;
  getKnowledgeDocumentsByDomain(tenantId: string, domainId: string): Promise<KnowledgeDocument[]>;
  createKnowledgeDocument(doc: InsertKnowledgeDocument): Promise<KnowledgeDocument>;
  updateKnowledgeDocument(id: string, data: Partial<InsertKnowledgeDocument>): Promise<KnowledgeDocument | undefined>;
  deleteKnowledgeDocument(id: string): Promise<boolean>;

  // Pricing Versions
  getPricingVersion(id: string): Promise<PricingVersion | undefined>;
  getPricingVersionsByDomain(tenantId: string, domainId: string): Promise<PricingVersion[]>;
  getActivePricingVersion(tenantId: string, domainId: string): Promise<PricingVersion | undefined>;
  createPricingVersion(version: InsertPricingVersion): Promise<PricingVersion>;
  updatePricingVersion(id: string, data: Partial<InsertPricingVersion>): Promise<PricingVersion | undefined>;
  deletePricingVersion(id: string): Promise<boolean>;

  // Pricing Items
  getPricingItem(id: string): Promise<PricingItem | undefined>;
  getPricingItemsByVersion(versionId: string): Promise<PricingItem[]>;
  createPricingItem(item: InsertPricingItem): Promise<PricingItem>;
  updatePricingItem(id: string, data: Partial<InsertPricingItem>): Promise<PricingItem | undefined>;
  deletePricingItem(id: string): Promise<boolean>;

  // Quote Requests
  getQuoteRequest(id: string): Promise<QuoteRequest | undefined>;
  getQuoteRequestsByDomain(tenantId: string, domainId?: string): Promise<QuoteRequest[]>;
  createQuoteRequest(request: InsertQuoteRequest): Promise<QuoteRequest>;
  updateQuoteRequest(id: string, data: Partial<InsertQuoteRequest>): Promise<QuoteRequest | undefined>;

  // Offers
  getOffer(id: string): Promise<Offer | undefined>;
  getOffersByDomain(tenantId: string, domainId?: string): Promise<Offer[]>;
  createOffer(offer: InsertOffer): Promise<Offer>;
  updateOffer(id: string, data: Partial<InsertOffer>): Promise<Offer | undefined>;

  // Templates
  getTemplate(id: string): Promise<Template | undefined>;
  getTemplatesByDomain(tenantId: string, domainId: string): Promise<Template[]>;
  getDefaultTemplate(tenantId: string, domainId: string): Promise<Template | undefined>;
  createTemplate(template: InsertTemplate): Promise<Template>;
  updateTemplate(id: string, data: Partial<InsertTemplate>): Promise<Template | undefined>;
  deleteTemplate(id: string): Promise<boolean>;

  // Outbox Events
  getOutboxEvent(id: string): Promise<OutboxEvent | undefined>;
  getOutboxEvents(tenantId: string): Promise<OutboxEvent[]>;
  createOutboxEvent(event: InsertOutboxEvent): Promise<OutboxEvent>;
  updateOutboxEvent(id: string, data: Partial<InsertOutboxEvent>): Promise<OutboxEvent | undefined>;

  // Audit Logs
  createAuditLog(log: InsertAuditLog): Promise<AuditLog>;
  getAuditLogs(tenantId: string, entityType?: string, entityId?: string): Promise<AuditLog[]>;

  // Conversations
  getConversation(id: number): Promise<Conversation | undefined>;
  getConversationsByDomain(tenantId: string, domainId: string): Promise<Conversation[]>;
  createConversation(conv: InsertConversation): Promise<Conversation>;

  // Messages
  getMessagesByConversation(conversationId: number): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;
}

export class DatabaseStorage implements IStorage {
  // Users
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async getUsers(tenantId: string): Promise<User[]> {
    return db.select().from(users).where(eq(users.tenantId, tenantId));
  }

  async getUsersByDomain(domainId: string): Promise<User[]> {
    return db.select().from(users).where(eq(users.domainId, domainId));
  }

  async createUser(user: InsertUser): Promise<User> {
    const [created] = await db.insert(users).values(user).returning();
    return created;
  }

  async updateUser(id: string, data: Partial<InsertUser>): Promise<User | undefined> {
    const [updated] = await db.update(users).set(data).where(eq(users.id, id)).returning();
    return updated;
  }

  async updateUserLastLogin(id: string): Promise<void> {
    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, id));
  }

  // Tenants
  async getTenant(id: string): Promise<Tenant | undefined> {
    const [tenant] = await db.select().from(tenants).where(eq(tenants.id, id));
    return tenant;
  }

  async getTenants(): Promise<Tenant[]> {
    return db.select().from(tenants).orderBy(tenants.createdAt);
  }

  async createTenant(tenant: InsertTenant): Promise<Tenant> {
    const [created] = await db.insert(tenants).values(tenant).returning();
    return created;
  }

  async updateTenant(id: string, data: Partial<InsertTenant>): Promise<Tenant | undefined> {
    const [updated] = await db.update(tenants).set({ ...data, updatedAt: new Date() }).where(eq(tenants.id, id)).returning();
    return updated;
  }

  // Domains
  async getDomain(id: string): Promise<Domain | undefined> {
    const [domain] = await db.select().from(domains).where(eq(domains.id, id));
    return domain;
  }

  async getDomainBySlug(slug: string): Promise<Domain | undefined> {
    const [domain] = await db.select().from(domains).where(eq(domains.slug, slug));
    return domain;
  }

  async getDomainsByTenant(tenantId: string): Promise<Domain[]> {
    return db.select().from(domains).where(eq(domains.tenantId, tenantId)).orderBy(desc(domains.createdAt));
  }

  async createDomain(domain: InsertDomain): Promise<Domain> {
    const [created] = await db.insert(domains).values(domain).returning();
    return created;
  }

  async updateDomain(id: string, data: Partial<InsertDomain>): Promise<Domain | undefined> {
    const [updated] = await db.update(domains).set({ ...data, updatedAt: new Date() }).where(eq(domains.id, id)).returning();
    return updated;
  }

  async deleteDomain(id: string): Promise<boolean> {
    const result = await db.delete(domains).where(eq(domains.id, id));
    return true;
  }

  // Knowledge Documents
  async getKnowledgeDocument(id: string): Promise<KnowledgeDocument | undefined> {
    const [doc] = await db.select().from(knowledgeDocuments).where(eq(knowledgeDocuments.id, id));
    return doc;
  }

  async getKnowledgeDocumentsByDomain(tenantId: string, domainId: string): Promise<KnowledgeDocument[]> {
    return db.select().from(knowledgeDocuments)
      .where(and(eq(knowledgeDocuments.tenantId, tenantId), eq(knowledgeDocuments.domainId, domainId)))
      .orderBy(desc(knowledgeDocuments.createdAt));
  }

  async createKnowledgeDocument(doc: InsertKnowledgeDocument): Promise<KnowledgeDocument> {
    const [created] = await db.insert(knowledgeDocuments).values(doc).returning();
    return created;
  }

  async updateKnowledgeDocument(id: string, data: Partial<InsertKnowledgeDocument>): Promise<KnowledgeDocument | undefined> {
    const [updated] = await db.update(knowledgeDocuments).set(data).where(eq(knowledgeDocuments.id, id)).returning();
    return updated;
  }

  async deleteKnowledgeDocument(id: string): Promise<boolean> {
    await db.delete(knowledgeDocuments).where(eq(knowledgeDocuments.id, id));
    return true;
  }

  // Pricing Versions
  async getPricingVersion(id: string): Promise<PricingVersion | undefined> {
    const [version] = await db.select().from(pricingVersions).where(eq(pricingVersions.id, id));
    return version;
  }

  async getPricingVersionsByDomain(tenantId: string, domainId: string): Promise<PricingVersion[]> {
    return db.select().from(pricingVersions)
      .where(and(eq(pricingVersions.tenantId, tenantId), eq(pricingVersions.domainId, domainId)))
      .orderBy(desc(pricingVersions.createdAt));
  }

  async getActivePricingVersion(tenantId: string, domainId: string): Promise<PricingVersion | undefined> {
    const [version] = await db.select().from(pricingVersions)
      .where(and(
        eq(pricingVersions.tenantId, tenantId),
        eq(pricingVersions.domainId, domainId),
        eq(pricingVersions.isActive, true)
      ));
    return version;
  }

  async createPricingVersion(version: InsertPricingVersion): Promise<PricingVersion> {
    const [created] = await db.insert(pricingVersions).values(version).returning();
    return created;
  }

  async updatePricingVersion(id: string, data: Partial<InsertPricingVersion>): Promise<PricingVersion | undefined> {
    const [updated] = await db.update(pricingVersions).set(data).where(eq(pricingVersions.id, id)).returning();
    return updated;
  }

  async deletePricingVersion(id: string): Promise<boolean> {
    await db.delete(pricingVersions).where(eq(pricingVersions.id, id));
    return true;
  }

  // Pricing Items
  async getPricingItem(id: string): Promise<PricingItem | undefined> {
    const [item] = await db.select().from(pricingItems).where(eq(pricingItems.id, id));
    return item;
  }

  async getPricingItemsByVersion(versionId: string): Promise<PricingItem[]> {
    return db.select().from(pricingItems).where(eq(pricingItems.pricingVersionId, versionId));
  }

  async createPricingItem(item: InsertPricingItem): Promise<PricingItem> {
    const [created] = await db.insert(pricingItems).values(item).returning();
    return created;
  }

  async updatePricingItem(id: string, data: Partial<InsertPricingItem>): Promise<PricingItem | undefined> {
    const [updated] = await db.update(pricingItems).set(data).where(eq(pricingItems.id, id)).returning();
    return updated;
  }

  async deletePricingItem(id: string): Promise<boolean> {
    await db.delete(pricingItems).where(eq(pricingItems.id, id));
    return true;
  }

  // Quote Requests
  async getQuoteRequest(id: string): Promise<QuoteRequest | undefined> {
    const [request] = await db.select().from(quoteRequests).where(eq(quoteRequests.id, id));
    return request;
  }

  async getQuoteRequestsByDomain(tenantId: string, domainId?: string): Promise<QuoteRequest[]> {
    if (domainId) {
      return db.select().from(quoteRequests)
        .where(and(eq(quoteRequests.tenantId, tenantId), eq(quoteRequests.domainId, domainId)))
        .orderBy(desc(quoteRequests.createdAt));
    }
    return db.select().from(quoteRequests)
      .where(eq(quoteRequests.tenantId, tenantId))
      .orderBy(desc(quoteRequests.createdAt));
  }

  async createQuoteRequest(request: InsertQuoteRequest): Promise<QuoteRequest> {
    const [created] = await db.insert(quoteRequests).values(request).returning();
    return created;
  }

  async updateQuoteRequest(id: string, data: Partial<InsertQuoteRequest>): Promise<QuoteRequest | undefined> {
    const [updated] = await db.update(quoteRequests).set({ ...data, updatedAt: new Date() }).where(eq(quoteRequests.id, id)).returning();
    return updated;
  }

  // Offers
  async getOffer(id: string): Promise<Offer | undefined> {
    const [offer] = await db.select().from(offers).where(eq(offers.id, id));
    return offer;
  }

  async getOffersByDomain(tenantId: string, domainId?: string): Promise<Offer[]> {
    if (domainId) {
      return db.select().from(offers)
        .where(and(eq(offers.tenantId, tenantId), eq(offers.domainId, domainId)))
        .orderBy(desc(offers.createdAt));
    }
    return db.select().from(offers)
      .where(eq(offers.tenantId, tenantId))
      .orderBy(desc(offers.createdAt));
  }

  async createOffer(offer: InsertOffer): Promise<Offer> {
    const [created] = await db.insert(offers).values(offer).returning();
    return created;
  }

  async updateOffer(id: string, data: Partial<InsertOffer>): Promise<Offer | undefined> {
    const [updated] = await db.update(offers).set({ ...data, updatedAt: new Date() }).where(eq(offers.id, id)).returning();
    return updated;
  }

  // Templates
  async getTemplate(id: string): Promise<Template | undefined> {
    const [template] = await db.select().from(templates).where(eq(templates.id, id));
    return template;
  }

  async getTemplatesByDomain(tenantId: string, domainId: string): Promise<Template[]> {
    return db.select().from(templates)
      .where(and(eq(templates.tenantId, tenantId), eq(templates.domainId, domainId)))
      .orderBy(desc(templates.createdAt));
  }

  async getDefaultTemplate(tenantId: string, domainId: string): Promise<Template | undefined> {
    const [template] = await db.select().from(templates)
      .where(and(
        eq(templates.tenantId, tenantId),
        eq(templates.domainId, domainId),
        eq(templates.isDefault, true)
      ));
    return template;
  }

  async createTemplate(template: InsertTemplate): Promise<Template> {
    const [created] = await db.insert(templates).values(template).returning();
    return created;
  }

  async updateTemplate(id: string, data: Partial<InsertTemplate>): Promise<Template | undefined> {
    const [updated] = await db.update(templates).set({ ...data, updatedAt: new Date() }).where(eq(templates.id, id)).returning();
    return updated;
  }

  async deleteTemplate(id: string): Promise<boolean> {
    await db.delete(templates).where(eq(templates.id, id));
    return true;
  }

  // Outbox Events
  async getOutboxEvent(id: string): Promise<OutboxEvent | undefined> {
    const [event] = await db.select().from(outboxEvents).where(eq(outboxEvents.id, id));
    return event;
  }

  async getOutboxEvents(tenantId: string): Promise<OutboxEvent[]> {
    return db.select().from(outboxEvents)
      .where(eq(outboxEvents.tenantId, tenantId))
      .orderBy(desc(outboxEvents.createdAt));
  }

  async createOutboxEvent(event: InsertOutboxEvent): Promise<OutboxEvent> {
    const [created] = await db.insert(outboxEvents).values(event).returning();
    return created;
  }

  async updateOutboxEvent(id: string, data: Partial<InsertOutboxEvent>): Promise<OutboxEvent | undefined> {
    const [updated] = await db.update(outboxEvents).set(data).where(eq(outboxEvents.id, id)).returning();
    return updated;
  }

  // Audit Logs
  async createAuditLog(log: InsertAuditLog): Promise<AuditLog> {
    const [created] = await db.insert(auditLogs).values(log).returning();
    return created;
  }

  async getAuditLogs(tenantId: string, entityType?: string, entityId?: string): Promise<AuditLog[]> {
    let query = db.select().from(auditLogs).where(eq(auditLogs.tenantId, tenantId));
    return query.orderBy(desc(auditLogs.createdAt));
  }

  // Conversations
  async getConversation(id: number): Promise<Conversation | undefined> {
    const [conv] = await db.select().from(conversations).where(eq(conversations.id, id));
    return conv;
  }

  async getConversationsByDomain(tenantId: string, domainId: string): Promise<Conversation[]> {
    return db.select().from(conversations)
      .where(and(eq(conversations.tenantId, tenantId), eq(conversations.domainId, domainId)))
      .orderBy(desc(conversations.createdAt));
  }

  async createConversation(conv: InsertConversation): Promise<Conversation> {
    const [created] = await db.insert(conversations).values(conv).returning();
    return created;
  }

  // Messages
  async getMessagesByConversation(conversationId: number): Promise<Message[]> {
    return db.select().from(messages).where(eq(messages.conversationId, conversationId)).orderBy(messages.createdAt);
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const [created] = await db.insert(messages).values(message).returning();
    return created;
  }
}

export const storage = new DatabaseStorage();
