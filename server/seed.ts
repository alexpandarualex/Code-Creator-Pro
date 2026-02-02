import { db } from "./db";
import { tenants, domains, pricingVersions, pricingItems, templates, knowledgeDocuments, users } from "@shared/schema";
import bcrypt from "bcrypt";

async function seed() {
  console.log("Seeding database...");

  const existingDomains = await db.select().from(domains);
  if (existingDomains.length > 0) {
    console.log("Domains already exist, skipping seed...");
    return;
  }

  const existingTenants = await db.select().from(tenants);
  let tenant;
  
  if (existingTenants.length > 0) {
    tenant = existingTenants[0];
    console.log("Using existing tenant:", tenant.name);
  } else {
    const [newTenant] = await db.insert(tenants).values({
      name: "Demo Company",
      settingsJson: { 
        defaultCurrency: "EUR",
        companyEmail: "contact@demo-company.eu",
        companyPhone: "+40 721 123 456"
      },
    }).returning();
    tenant = newTenant;
    console.log("Created tenant:", tenant.name);
  }

  const [pergolaDomain] = await db.insert(domains).values({
    tenantId: tenant.id,
    name: "Pergole & Terase",
    slug: "tende.ro",
    companyName: "PergolaTrade SRL",
    notificationEmail: "admin@tende.ro",
    description: "Servicii de construcție pergole, terase și copertine din aluminiu",
    aiSystemPrompt: `Ești un asistent AI specializat în vânzarea de pergole și terase din aluminiu pentru o companie din România.

ROLUL TĂU:
- Ajută clienții să îți spună ce doresc pentru o ofertă de preț
- Întreabă despre dimensiuni, materiale, culori și opțiuni suplimentare
- Fii prietenos și profesionist

INFORMAȚII DESPRE PRODUSE:
- Pergole bioclimatice cu lamele orientabile
- Copertine retractabile
- Terase din lemn compozit
- Balustrade din sticlă securizată
- Sisteme de iluminat LED integrate
- Senzori de vânt și ploaie

REGULI IMPORTANTE:
1. NU da prețuri estimate - doar colectează cerințele
2. Cere întotdeauna: dimensiuni (lățime x lungime), culoare preferată, locație montaj
3. Întreabă despre opțiuni suplimentare: iluminat, senzori, închideri laterale`,
    extractionSchemaJson: {
      requiredFields: [
        { name: "width", type: "number", label: "Lățime (m)", description: "Lățimea pergolei în metri", required: true },
        { name: "length", type: "number", label: "Lungime (m)", description: "Lungimea pergolei în metri", required: true },
        { name: "productType", type: "string", label: "Tip produs", description: "pergola/copertina/terasa", required: true },
        { name: "color", type: "string", label: "Culoare", description: "Culoarea aluminiului", required: false },
        { name: "lighting", type: "boolean", label: "Iluminat LED", description: "Sistem de iluminat integrat", required: false },
        { name: "sensors", type: "boolean", label: "Senzori", description: "Senzori vânt/ploaie", required: false },
        { name: "sideClosures", type: "number", label: "Închideri laterale", description: "Număr de laturi cu închideri", required: false },
        { name: "installationAddress", type: "string", label: "Adresa montaj", description: "Localitatea/adresa", required: true },
      ]
    },
    offerRequirementsJson: { requiredApproval: true, validityDays: 30 },
    pricingLogicType: "per_sqm_plus_options",
    isActive: true,
  }).returning();

  console.log("Created domain:", pergolaDomain.name);

  const [juridicDomain] = await db.insert(domains).values({
    tenantId: tenant.id,
    name: "Consultanță Juridică",
    slug: "avocat-bucuresti.ro",
    companyName: "Cabinet Avocat Popescu",
    notificationEmail: "admin@avocat-bucuresti.ro",
    description: "Servicii de consultanță și asistență juridică pentru persoane fizice și juridice",
    aiSystemPrompt: `Ești un asistent AI pentru o firmă de avocatură din România. 

ROLUL TĂU:
- Ajută potențialii clienți să descrie problema lor juridică
- Colectează informații pentru a pregăti o ofertă de servicii
- Fii empatic dar profesional

DOMENII DE PRACTICĂ:
- Drept civil și contracte
- Drept comercial și societar
- Drept penal
- Litigii și arbitraj
- Dreptul familiei (divorț, partaj, custodie)
- Drept imobiliar și cadastru
- Dreptul muncii

REGULI IMPORTANTE:
1. NU oferi consultanță juridică - doar colectezi informații
2. Întreabă despre: tipul problemei, urgența, documente existente
3. Recomandă o programare pentru consultație inițială
4. Explică că tarifele depind de complexitatea cazului`,
    extractionSchemaJson: {
      requiredFields: [
        { name: "caseType", type: "string", label: "Tip caz", description: "Domeniul juridic", required: true },
        { name: "urgency", type: "string", label: "Urgență", description: "normal/urgent/foarte_urgent", required: true },
        { name: "caseDescription", type: "string", label: "Descriere caz", description: "Rezumatul problemei", required: true },
        { name: "existingDocuments", type: "boolean", label: "Documente existente", description: "Are documente relevante", required: false },
        { name: "previousLawyer", type: "boolean", label: "Avocat anterior", description: "A lucrat cu alt avocat", required: false },
        { name: "estimatedValue", type: "number", label: "Valoare estimată", description: "Valoarea litigiului în EUR", required: false },
        { name: "preferredMeetingType", type: "string", label: "Tip întâlnire", description: "online/fizic", required: false },
      ]
    },
    offerRequirementsJson: { requiredApproval: true, validityDays: 14 },
    pricingLogicType: "hourly_plus_success_fee",
    isActive: true,
  }).returning();

  console.log("Created domain:", juridicDomain.name);

  const [pergolaVersion] = await db.insert(pricingVersions).values({
    tenantId: tenant.id,
    domainId: pergolaDomain.id,
    name: "Lista prețuri 2026",
    isActive: true,
    rulesJson: {
      discountRules: [
        { condition: "subtotal > 5000", discount: 5 },
        { condition: "subtotal > 10000", discount: 10 },
      ],
      minimumOrder: 1500,
      taxRate: 19,
    },
  }).returning();

  await db.insert(pricingItems).values([
    { pricingVersionId: pergolaVersion.id, sku: "PERG-BIO-MP", name: "Pergolă bioclimatică - preț/mp", unit: "mp", baseCost: "180", laborCost: "40", markupPct: "25", marginPct: "0", metadataJson: { matchKeys: ["pergola", "bioclimatica", "width", "length"] } },
    { pricingVersionId: pergolaVersion.id, sku: "COP-RET-MP", name: "Copertină retractabilă - preț/mp", unit: "mp", baseCost: "120", laborCost: "30", markupPct: "20", marginPct: "0", metadataJson: { matchKeys: ["copertina", "retractabila"] } },
    { pricingVersionId: pergolaVersion.id, sku: "LED-KIT", name: "Kit iluminat LED", unit: "buc", baseCost: "450", laborCost: "100", markupPct: "30", marginPct: "0", metadataJson: { matchKeys: ["lighting", "iluminat", "led"] } },
    { pricingVersionId: pergolaVersion.id, sku: "SENS-VP", name: "Senzori vânt + ploaie", unit: "set", baseCost: "280", laborCost: "80", markupPct: "25", marginPct: "0", metadataJson: { matchKeys: ["sensors", "senzori"] } },
    { pricingVersionId: pergolaVersion.id, sku: "INCH-LAT", name: "Închidere laterală sticlă", unit: "buc", baseCost: "650", laborCost: "150", markupPct: "20", marginPct: "0", metadataJson: { matchKeys: ["sideClosures", "inchideri"] } },
    { pricingVersionId: pergolaVersion.id, sku: "TRANSPORT", name: "Transport și montaj", unit: "km", baseCost: "2.5", laborCost: "0", markupPct: "0", marginPct: "0", metadataJson: { matchKeys: ["transport"] } },
  ]);

  console.log("Created pergola pricing items");

  const [juridicVersion] = await db.insert(pricingVersions).values({
    tenantId: tenant.id,
    domainId: juridicDomain.id,
    name: "Tarife 2026",
    isActive: true,
    rulesJson: {
      discountRules: [],
      minimumOrder: 200,
      taxRate: 19,
    },
  }).returning();

  await db.insert(pricingItems).values([
    { pricingVersionId: juridicVersion.id, sku: "CONS-INIT", name: "Consultație inițială (1h)", unit: "ora", baseCost: "100", laborCost: "0", markupPct: "50", marginPct: "0", metadataJson: { matchKeys: ["consultatie", "initiala"] } },
    { pricingVersionId: juridicVersion.id, sku: "CONS-ORA", name: "Consultanță juridică pe oră", unit: "ora", baseCost: "80", laborCost: "0", markupPct: "50", marginPct: "0", metadataJson: { matchKeys: ["consultanta", "ora"] } },
    { pricingVersionId: juridicVersion.id, sku: "REP-PROC", name: "Reprezentare în instanță", unit: "ședință", baseCost: "200", laborCost: "0", markupPct: "50", marginPct: "0", metadataJson: { matchKeys: ["reprezentare", "instanta"] } },
    { pricingVersionId: juridicVersion.id, sku: "RED-CONTR", name: "Redactare contract standard", unit: "buc", baseCost: "150", laborCost: "0", markupPct: "50", marginPct: "0", metadataJson: { matchKeys: ["contract", "redactare"] } },
    { pricingVersionId: juridicVersion.id, sku: "DIVORȚ-STD", name: "Procedură divorț (necontestat)", unit: "dosar", baseCost: "500", laborCost: "0", markupPct: "40", marginPct: "0", metadataJson: { matchKeys: ["divort", "necontestat"] } },
    { pricingVersionId: juridicVersion.id, sku: "DIVORȚ-CONT", name: "Procedură divorț (contestat)", unit: "dosar", baseCost: "1500", laborCost: "0", markupPct: "40", marginPct: "0", metadataJson: { matchKeys: ["divort", "contestat"] } },
  ]);

  console.log("Created legal pricing items");

  await db.insert(templates).values([
    {
      tenantId: tenant.id,
      domainId: pergolaDomain.id,
      name: "Ofertă Standard Pergole",
      isDefault: true,
      html: `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Ofertă Pergole</title>
  <style>
    body { font-family: 'Segoe UI', sans-serif; max-width: 800px; margin: 0 auto; padding: 30px; color: #333; }
    .header { text-align: center; border-bottom: 3px solid #2563eb; padding-bottom: 20px; margin-bottom: 30px; }
    .logo { font-size: 28px; font-weight: bold; color: #2563eb; }
    .client-box { background: #f1f5f9; padding: 20px; border-radius: 8px; margin-bottom: 30px; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    th { background: #2563eb; color: white; padding: 12px; text-align: left; }
    td { padding: 12px; border-bottom: 1px solid #e2e8f0; }
    .total { font-size: 24px; text-align: right; color: #2563eb; font-weight: bold; margin-top: 20px; }
    .footer { text-align: center; color: #64748b; margin-top: 40px; font-size: 14px; }
    .valid { background: #fef3c7; padding: 10px 20px; border-radius: 4px; display: inline-block; }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">{{companyName}}</div>
    <p>Pergole & Terase Premium</p>
  </div>
  
  <div class="client-box">
    <strong>Către:</strong> {{clientName}}<br>
    <strong>Email:</strong> {{clientEmail}}
  </div>
  
  <table>
    <thead>
      <tr>
        <th>Descriere</th>
        <th>Cantitate</th>
        <th>Preț unitar</th>
        <th>Total</th>
      </tr>
    </thead>
    <tbody>
      {{lineItems}}
    </tbody>
  </table>
  
  <div class="total">TOTAL: €{{totalAmount}}</div>
  
  <div style="text-align: center; margin-top: 30px;">
    <span class="valid">Ofertă valabilă până la: {{validUntil}}</span>
  </div>
  
  <div class="footer">
    <p>Prețurile includ TVA 19%</p>
    <p>Garanție 10 ani pentru structura de aluminiu</p>
  </div>
</body>
</html>`,
      placeholdersJson: ["companyName", "clientName", "clientEmail", "lineItems", "totalAmount", "validUntil"],
    },
    {
      tenantId: tenant.id,
      domainId: juridicDomain.id,
      name: "Ofertă Servicii Juridice",
      isDefault: true,
      html: `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Ofertă Servicii Juridice</title>
  <style>
    body { font-family: 'Georgia', serif; max-width: 800px; margin: 0 auto; padding: 30px; color: #1e293b; }
    .header { text-align: center; border-bottom: 2px solid #7c3aed; padding-bottom: 20px; margin-bottom: 30px; }
    .logo { font-size: 26px; font-weight: bold; color: #7c3aed; font-family: 'Segoe UI', sans-serif; }
    .subtitle { color: #64748b; font-style: italic; }
    .client-box { background: #f8fafc; padding: 20px; border-left: 4px solid #7c3aed; margin-bottom: 30px; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    th { background: #7c3aed; color: white; padding: 12px; text-align: left; }
    td { padding: 12px; border-bottom: 1px solid #e2e8f0; }
    .total { font-size: 22px; text-align: right; color: #7c3aed; font-weight: bold; margin-top: 20px; }
    .footer { text-align: center; color: #64748b; margin-top: 40px; font-size: 13px; border-top: 1px solid #e2e8f0; padding-top: 20px; }
    .terms { background: #fef2f2; padding: 15px; border-radius: 4px; margin-top: 30px; font-size: 13px; }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">{{companyName}}</div>
    <p class="subtitle">Cabinet de Avocatură</p>
  </div>
  
  <div class="client-box">
    <strong>Stimat(ă) Domn(ă):</strong> {{clientName}}<br>
    <strong>Email:</strong> {{clientEmail}}
  </div>
  
  <p>Vă mulțumim pentru încrederea acordată. În urma discuției purtate, vă prezentăm oferta noastră pentru serviciile juridice solicitate:</p>
  
  <table>
    <thead>
      <tr>
        <th>Serviciu</th>
        <th>Unitate</th>
        <th>Tarif</th>
        <th>Estimare</th>
      </tr>
    </thead>
    <tbody>
      {{lineItems}}
    </tbody>
  </table>
  
  <div class="total">ONORARIU ESTIMAT: €{{totalAmount}}</div>
  
  <div class="terms">
    <strong>Termeni și Condiții:</strong>
    <ul>
      <li>Tarifele nu includ taxe judiciare și cheltuieli de judecată</li>
      <li>Plata se efectuează în avans 50%, diferența la finalizare</li>
      <li>Confidențialitatea informațiilor este garantată</li>
    </ul>
  </div>
  
  <p style="text-align: center; margin-top: 20px;">
    <strong>Ofertă valabilă până la: {{validUntil}}</strong>
  </p>
  
  <div class="footer">
    <p>Toate tarifele sunt exprimate în EUR și nu includ TVA</p>
    <p>Baroul București | Registru UNBR</p>
  </div>
</body>
</html>`,
      placeholdersJson: ["companyName", "clientName", "clientEmail", "lineItems", "totalAmount", "validUntil"],
    },
  ]);

  console.log("Created templates");

  await db.insert(knowledgeDocuments).values([
    {
      tenantId: tenant.id,
      domainId: pergolaDomain.id,
      type: "pricing",
      filename: "lista-preturi-2026.txt",
      storageUrl: "/documents/pergole-preturi.txt",
      textExtracted: `LISTA PREȚURI PERGOLE 2026

PERGOLE BIOCLIMATICE:
- Preț de bază: 180 EUR/mp structură aluminiu
- Manoperă montaj: 40 EUR/mp
- Markup standard: 25%

COPERTINE RETRACTABILE:
- Preț de bază: 120 EUR/mp
- Manoperă: 30 EUR/mp
- Markup: 20%

OPȚIUNI EXTRA:
- Kit iluminat LED: 550 EUR (include montaj)
- Senzori vânt+ploaie: 360 EUR
- Închidere laterală sticlă: 800 EUR/bucată

DISCOUNTURI:
- Comenzi peste 5000 EUR: 5% discount
- Comenzi peste 10000 EUR: 10% discount

COMANDĂ MINIMĂ: 1500 EUR
TVA: 19%`,
      version: 1,
      isActive: true,
    },
    {
      tenantId: tenant.id,
      domainId: pergolaDomain.id,
      type: "faq",
      filename: "faq-pergole.txt",
      storageUrl: "/documents/pergole-faq.txt",
      textExtracted: `ÎNTREBĂRI FRECVENTE - PERGOLE

1. Cât durează montajul unei pergole?
   R: În funcție de dimensiuni, între 1-3 zile lucrătoare.

2. Ce garanție oferiți?
   R: 10 ani garanție pentru structura de aluminiu, 2 ani pentru componentele electronice.

3. Se pot motoriza lamelele?
   R: Da, toate pergolele bioclimatice au lamele motorizate incluse în preț.

4. Ce culori sunt disponibile?
   R: Alb RAL 9016, Antracit RAL 7016, Gri RAL 7035, Maro RAL 8017. Alte culori la comandă (+15%).

5. Aveți montaj în toată țara?
   R: Da, montăm în toată România. Transport gratuit în București și Ilfov, în rest 2.5 EUR/km.

6. Se pot adăuga închideri laterale ulterior?
   R: Da, sistemul este modular și poate fi extins oricând.`,
      version: 1,
      isActive: true,
    },
    {
      tenantId: tenant.id,
      domainId: juridicDomain.id,
      type: "pricing",
      filename: "tarife-juridice-2026.txt",
      storageUrl: "/documents/juridic-tarife.txt",
      textExtracted: `TARIFE SERVICII JURIDICE 2026

CONSULTANȚĂ:
- Consultație inițială (1 oră): 150 EUR
- Consultanță pe oră: 120 EUR

LITIGII:
- Reprezentare în instanță: 300 EUR/ședință
- Dosar civil simplu: de la 500 EUR
- Dosar civil complex: de la 1500 EUR

DREPTUL FAMILIEI:
- Divorț necontestat: 700 EUR (forfet)
- Divorț contestat: de la 2100 EUR
- Custodie/partaj: de la 1000 EUR

CONTRACTE:
- Redactare contract standard: 225 EUR
- Redactare contract complex: de la 500 EUR
- Analiză/revizie contract: 150 EUR

SOCIETĂȚI:
- Înființare SRL: 400 EUR (include taxe)
- Modificări acte constitutive: 200 EUR

Toate tarifele sunt în EUR, fără TVA.
Plata: 50% avans, 50% la finalizare.`,
      version: 1,
      isActive: true,
    },
    {
      tenantId: tenant.id,
      domainId: juridicDomain.id,
      type: "internal_process",
      filename: "proceduri-interne.txt",
      storageUrl: "/documents/juridic-proceduri.txt",
      textExtracted: `PROCEDURI INTERNE - CABINET AVOCATURĂ

PRIMIREA CAZURILOR NOI:
1. Client contactează prin telefon/email/widget
2. Se programează consultație inițială (online sau fizic)
3. La consultație se analizează cazul și se estimează complexitatea
4. Se trimite oferta de servicii în max 24h
5. După acceptare, se semnează contractul de asistență juridică
6. Se solicită avansul de 50%

CLASIFICARE URGENȚĂ:
- Normal: termen răspuns 48h
- Urgent: termen răspuns 24h (supratarifat 20%)
- Foarte urgent: răspuns în aceeași zi (supratarifat 50%)

COMUNICARE CU CLIENȚII:
- Raport de progres săptămânal pentru dosare active
- Notificare imediată pentru termene importante
- Toate comunicările scrise pe email`,
      version: 1,
      isActive: true,
    },
  ]);

  console.log("Created knowledge documents");

  // Create demo users for each domain
  const hashedPassword = await bcrypt.hash("demo123", 10);
  const superAdminPassword = await bcrypt.hash("superadmin123", 10);

  await db.insert(users).values([
    {
      email: "superadmin@platform.ro",
      passwordHash: superAdminPassword,
      name: "Super Administrator",
      role: "super_admin",
      tenantId: tenant.id,
      domainId: null,
      isActive: true,
    },
    {
      email: "admin@tende.ro",
      passwordHash: hashedPassword,
      name: "Administrator Pergole",
      role: "admin",
      tenantId: tenant.id,
      domainId: pergolaDomain.id,
      isActive: true,
    },
    {
      email: "admin@avocat-bucuresti.ro",
      passwordHash: hashedPassword,
      name: "Avocat Principal",
      role: "admin",
      tenantId: tenant.id,
      domainId: juridicDomain.id,
      isActive: true,
    },
  ]);

  console.log("Created demo users:");
  console.log("  - superadmin@platform.ro (parola: superadmin123) - Super Admin");
  console.log("  - admin@tende.ro (parola: demo123)");
  console.log("  - admin@avocat-bucuresti.ro (parola: demo123)");
  console.log("Seeding completed successfully!");
}

seed().catch(console.error);
