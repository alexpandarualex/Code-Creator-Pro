import nodemailer from "nodemailer";
import type { Domain } from "@shared/schema";

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{
    filename: string;
    content: Buffer | string;
    contentType?: string;
  }>;
}

export async function createTransporter(domain: Domain) {
  if (!domain.smtpHost || !domain.smtpUser || !domain.smtpPassword) {
    throw new Error("SMTP nu este configurat pentru acest domeniu");
  }

  return nodemailer.createTransport({
    host: domain.smtpHost,
    port: domain.smtpPort || 587,
    secure: domain.smtpSecure || false,
    auth: {
      user: domain.smtpUser,
      pass: domain.smtpPassword,
    },
  });
}

export async function sendEmail(domain: Domain, options: EmailOptions) {
  const transporter = await createTransporter(domain);

  const info = await transporter.sendMail({
    from: `"${domain.companyName || domain.name}" <${domain.smtpUser}>`,
    to: options.to,
    subject: options.subject,
    html: options.html,
    text: options.text,
    attachments: options.attachments,
  });

  return info;
}

export async function sendTestEmail(domain: Domain) {
  const to = domain.notificationEmail || domain.smtpUser;
  if (!to) {
    throw new Error("Nicio adresă de email pentru notificări configurată");
  }

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
    </head>
    <body style="font-family: Arial, sans-serif; padding: 20px;">
      <h1 style="color: #333;">Email de test</h1>
      <p>Acesta este un email de test pentru a verifica configurația SMTP.</p>
      <p><strong>Domeniu:</strong> ${domain.name}</p>
      <p><strong>Companie:</strong> ${domain.companyName || "Neconfigurat"}</p>
      <p><strong>Server SMTP:</strong> ${domain.smtpHost}:${domain.smtpPort}</p>
      <hr style="border: 1px solid #eee; margin: 20px 0;">
      <p style="color: #666; font-size: 12px;">
        Dacă primiți acest email, configurația SMTP funcționează corect.
      </p>
    </body>
    </html>
  `;

  return sendEmail(domain, {
    to,
    subject: `[Test] Verificare configurație SMTP - ${domain.name}`,
    html,
    text: `Email de test pentru ${domain.name}. Configurația SMTP funcționează corect.`,
  });
}

export async function sendNewQuoteNotification(domain: Domain, quoteData: {
  clientName?: string;
  clientEmail?: string;
  clientPhone?: string;
  summary: string;
  quoteId: string;
}) {
  const to = domain.notificationEmail || domain.smtpUser;
  if (!to) {
    console.log("No notification email configured for domain:", domain.name);
    return null;
  }

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
    </head>
    <body style="font-family: Arial, sans-serif; padding: 20px; background-color: #f5f5f5;">
      <div style="max-width: 600px; margin: 0 auto; background: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
        <h1 style="color: #333; border-bottom: 2px solid ${domain.primaryColor || '#3b82f6'}; padding-bottom: 10px;">
          Cerere Nouă de Ofertă
        </h1>
        
        <div style="background: #f8f9fa; padding: 15px; border-radius: 4px; margin: 20px 0;">
          <h3 style="margin-top: 0;">Detalii Client</h3>
          <p><strong>Nume:</strong> ${quoteData.clientName || "Nespecificat"}</p>
          <p><strong>Email:</strong> ${quoteData.clientEmail || "Nespecificat"}</p>
          <p><strong>Telefon:</strong> ${quoteData.clientPhone || "Nespecificat"}</p>
        </div>

        <div style="margin: 20px 0;">
          <h3>Sumar Cerere</h3>
          <p style="white-space: pre-wrap;">${quoteData.summary}</p>
        </div>

        <div style="text-align: center; margin-top: 30px;">
          <a href="${process.env.REPLIT_DEPLOYMENT_URL || 'http://localhost:5000'}/quotes" 
             style="background: ${domain.primaryColor || '#3b82f6'}; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">
            Vezi Cererea
          </a>
        </div>

        <hr style="border: 1px solid #eee; margin: 30px 0;">
        <p style="color: #666; font-size: 12px; text-align: center;">
          ${domain.companyName || domain.name} - Sistem de Gestionare Oferte
        </p>
      </div>
    </body>
    </html>
  `;

  return sendEmail(domain, {
    to,
    subject: `[Cerere Nouă] ${quoteData.clientName || quoteData.clientEmail || "Client nou"} - ${domain.name}`,
    html,
    text: `Cerere nouă de ofertă de la ${quoteData.clientName || quoteData.clientEmail || "client"}. ${quoteData.summary}`,
  });
}

export async function sendOfferEmail(domain: Domain, offerData: {
  clientEmail: string;
  clientName?: string;
  offerHtml: string;
  pdfBuffer?: Buffer;
  offerNumber: string;
}) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
    </head>
    <body style="font-family: Arial, sans-serif; padding: 20px; background-color: #f5f5f5;">
      <div style="max-width: 600px; margin: 0 auto; background: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
        <h1 style="color: #333; border-bottom: 2px solid ${domain.primaryColor || '#3b82f6'}; padding-bottom: 10px;">
          Oferta Dumneavoastră
        </h1>
        
        <p>Stimate/Stimată ${offerData.clientName || "Client"},</p>
        
        <p>Vă mulțumim pentru interesul acordat serviciilor noastre. 
           Găsiți atașat oferta personalizată pentru cererea dumneavoastră.</p>

        <div style="background: #f8f9fa; padding: 20px; border-radius: 4px; margin: 20px 0;">
          ${offerData.offerHtml}
        </div>

        <p>Pentru orice întrebări sau clarificări, nu ezitați să ne contactați.</p>

        <hr style="border: 1px solid #eee; margin: 30px 0;">
        <p style="color: #666; font-size: 12px;">
          Cu stimă,<br>
          <strong>${domain.companyName || domain.name}</strong>
        </p>
      </div>
    </body>
    </html>
  `;

  const attachments = offerData.pdfBuffer ? [{
    filename: `Oferta_${offerData.offerNumber}.pdf`,
    content: offerData.pdfBuffer,
    contentType: "application/pdf",
  }] : undefined;

  return sendEmail(domain, {
    to: offerData.clientEmail,
    subject: `Ofertă ${offerData.offerNumber} - ${domain.companyName || domain.name}`,
    html,
    text: `Oferta ${offerData.offerNumber} de la ${domain.companyName || domain.name}`,
    attachments,
  });
}
