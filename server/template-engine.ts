interface LineItem {
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

interface TemplateContext {
  clientName?: string;
  clientEmail?: string;
  companyName?: string;
  lineItems?: LineItem[];
  totalAmount?: string;
  validUntil?: string;
  [key: string]: unknown;
}

class TemplateEngine {
  render(template: string, context: TemplateContext): string {
    if (!template) {
      return this.getDefaultTemplate(context);
    }

    let result = template;

    for (const [key, value] of Object.entries(context)) {
      if (key === "lineItems" && Array.isArray(value)) {
        const lineItemsHtml = this.renderLineItems(value as LineItem[]);
        result = result.replace(/\{\{lineItems\}\}/g, lineItemsHtml);
        result = result.replace(/\{\{#each lineItems\}\}[\s\S]*?\{\{\/each\}\}/g, lineItemsHtml);
      } else if (typeof value === "string" || typeof value === "number") {
        const regex = new RegExp(`\\{\\{${key}\\}\\}`, "g");
        result = result.replace(regex, String(value));
      }
    }

    result = result.replace(/\{\{[^}]+\}\}/g, "");

    return result;
  }

  private renderLineItems(lineItems: LineItem[]): string {
    if (!lineItems || lineItems.length === 0) {
      return "<tr><td colspan='4' style='text-align: center; padding: 20px;'>No items</td></tr>";
    }

    return lineItems
      .map(
        (item) => `
        <tr>
          <td style="padding: 12px; border-bottom: 1px solid #eee;">${item.name}</td>
          <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
          <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">$${item.unitPrice.toFixed(2)}</td>
          <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right; font-weight: bold;">$${item.total.toFixed(2)}</td>
        </tr>
      `
      )
      .join("");
  }

  private getDefaultTemplate(context: TemplateContext): string {
    const lineItemsHtml = context.lineItems 
      ? this.renderLineItems(context.lineItems) 
      : "";

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Quote Offer</title>
  <style>
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; max-width: 800px; margin: 0 auto; padding: 20px; }
    .header { text-align: center; border-bottom: 2px solid #4F46E5; padding-bottom: 20px; margin-bottom: 30px; }
    .company-name { font-size: 28px; font-weight: bold; color: #4F46E5; }
    .offer-title { font-size: 20px; color: #666; margin-top: 10px; }
    .client-info { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 30px; }
    .items-table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
    .items-table th { background: #4F46E5; color: white; padding: 12px; text-align: left; }
    .items-table th:nth-child(2), .items-table th:nth-child(3), .items-table th:nth-child(4) { text-align: right; }
    .total-row { font-size: 18px; font-weight: bold; }
    .footer { text-align: center; color: #666; font-size: 14px; margin-top: 40px; padding-top: 20px; border-top: 1px solid #eee; }
    .valid-until { background: #fef3c7; padding: 10px 20px; border-radius: 4px; display: inline-block; margin: 20px 0; }
  </style>
</head>
<body>
  <div class="header">
    <div class="company-name">${context.companyName || "Company Name"}</div>
    <div class="offer-title">Quote Offer</div>
  </div>
  
  <div class="client-info">
    <strong>Prepared for:</strong><br>
    ${context.clientName || "Valued Customer"}<br>
    ${context.clientEmail || ""}
  </div>
  
  <table class="items-table">
    <thead>
      <tr>
        <th>Description</th>
        <th style="text-align: center;">Qty</th>
        <th style="text-align: right;">Unit Price</th>
        <th style="text-align: right;">Total</th>
      </tr>
    </thead>
    <tbody>
      ${lineItemsHtml}
      <tr class="total-row">
        <td colspan="3" style="padding: 20px 12px; text-align: right; border-top: 2px solid #4F46E5;">Total Amount:</td>
        <td style="padding: 20px 12px; text-align: right; border-top: 2px solid #4F46E5; color: #4F46E5;">$${context.totalAmount || "0.00"}</td>
      </tr>
    </tbody>
  </table>
  
  <div style="text-align: center;">
    <div class="valid-until">
      This offer is valid until: <strong>${context.validUntil || "30 days from issue"}</strong>
    </div>
  </div>
  
  <div class="footer">
    <p>Thank you for considering our services!</p>
    <p>If you have any questions, please don't hesitate to contact us.</p>
  </div>
</body>
</html>
    `;
  }

  extractPlaceholders(template: string): string[] {
    const matches = template.match(/\{\{([^}]+)\}\}/g) || [];
    return matches
      .map((m) => m.replace(/\{\{|\}\}/g, "").trim())
      .filter((p) => !p.startsWith("#") && !p.startsWith("/"));
  }
}

export const templateEngine = new TemplateEngine();
