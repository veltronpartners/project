import type { CompanyBranding } from "@/lib/branding";

export type TemplateStyle = "standard" | "formal" | "announcement" | "minimal";

/** Returns true when the recipient address belongs to the company's own domain.
 *  Internal emails are exempt from the branded footer. */
export function isInternalEmail(to: string): boolean {
  const domain = process.env.COMPANY_EMAIL_DOMAIN ?? "veltronpartners.com";
  const addresses = to.split(",").map((a) => a.trim()).filter(Boolean);
  return addresses.length > 0 && addresses.every((a) => a.toLowerCase().endsWith(`@${domain}`));
}

// ─── Shared building blocks ───────────────────────────────────────────────────

function logoBlock(branding: CompanyBranding, textColor: string): string {
  const { logo_url, footer_company_name } = branding;
  if (logo_url) {
    return `<img src="${logo_url}" alt="${footer_company_name ?? "Company"}" style="max-height:64px;max-width:240px;object-fit:contain;display:block;margin:0 auto;" />`;
  }
  return `<span style="font-size:22px;font-weight:bold;color:${textColor};letter-spacing:0.05em;">${footer_company_name ?? "Veltron Partners"}</span>`;
}

function mandatoryFooter(branding: CompanyBranding): string {
  const { footer_company_name, footer_address, footer_phone, footer_website, footer_email,
          footer_social_links, footer_banner_url, footer_pdf_url, footer_pdf_label,
          primary_color } = branding;

  const details = [
    footer_company_name ? `<strong>${footer_company_name}</strong>` : null,
    footer_address ? footer_address.replace(/\n/g, " · ") : null,
    footer_phone,
    footer_email
      ? `<a href="mailto:${footer_email}" style="color:${primary_color};text-decoration:none;">${footer_email}</a>`
      : null,
    footer_website
      ? `<a href="${footer_website}" style="color:${primary_color};text-decoration:none;">${footer_website}</a>`
      : null,
  ].filter(Boolean).join("<br/>");

  const socialHtml = footer_social_links.length
    ? `<div style="margin-top:8px;">${footer_social_links
        .map(({ label, url }) => `<a href="${url}" style="color:${primary_color};text-decoration:none;margin:0 5px;">${label}</a>`)
        .join("&nbsp;·&nbsp;")}</div>`
    : "";

  const bannerHtml = footer_banner_url
    ? `<div style="margin-bottom:12px;"><img src="${footer_banner_url}" alt="Banner" style="max-width:100%;height:auto;border-radius:4px;display:block;margin:0 auto;" /></div>`
    : "";

  const pdfHtml = footer_pdf_url
    ? `<div style="margin-top:10px;"><a href="${footer_pdf_url}" style="display:inline-block;background:${primary_color};color:#ffffff;padding:7px 18px;border-radius:4px;font-size:12px;font-weight:bold;text-decoration:none;">${footer_pdf_label ?? "Company Profile"}</a></div>`
    : "";

  return `
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
      <tr>
        <td style="background:#f8f8f8;border-top:2px solid ${primary_color};padding:20px 32px;text-align:center;font-size:12px;color:#888888;line-height:1.7;">
          ${bannerHtml}
          ${details}
          ${socialHtml}
          ${pdfHtml}
        </td>
      </tr>
    </table>`;
}

// ─── Template: Standard ───────────────────────────────────────────────────────

function buildStandard(branding: CompanyBranding, bodyHtml: string): string {
  const { primary_color } = branding;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#f2f2f2;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f2;padding:24px 0;">
<tr><td>
  <table width="600" cellpadding="0" cellspacing="0" align="center" style="max-width:600px;width:100%;background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">
    <tr><td style="background:#ffffff;padding:28px 32px;text-align:center;border-bottom:1px solid #eeeeee;">${logoBlock(branding, primary_color)}</td></tr>
    <tr><td style="padding:36px 32px;color:#1a1a1a;font-size:15px;line-height:1.8;">${bodyHtml}</td></tr>
    <tr><td>${mandatoryFooter(branding)}</td></tr>
  </table>
</td></tr>
</table>
</body></html>`;
}

// ─── Template: Formal ─────────────────────────────────────────────────────────

function buildFormal(branding: CompanyBranding, bodyHtml: string): string {
  const { primary_color, footer_company_name } = branding;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#e8e4dc;font-family:Georgia,'Times New Roman',serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#e8e4dc;padding:32px 0;">
<tr><td>
  <table width="620" cellpadding="0" cellspacing="0" align="center" style="max-width:620px;width:100%;background:#ffffff;border:1px solid #d4cfc4;">
    <tr><td style="border-bottom:4px solid ${primary_color};padding:24px 40px;background:#faf9f6;">
      <table width="100%" cellpadding="0" cellspacing="0"><tr>
        <td style="vertical-align:middle;">${logoBlock(branding, primary_color)}</td>
        <td style="text-align:right;vertical-align:middle;font-size:11px;color:#888;font-family:Arial,sans-serif;letter-spacing:0.05em;text-transform:uppercase;">${footer_company_name ?? "Veltron Partners"}<br/>Official Correspondence</td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:40px 40px 32px;color:#1a1a1a;font-size:15px;line-height:1.9;border-bottom:1px solid #e8e4dc;">${bodyHtml}</td></tr>
    <tr><td>${mandatoryFooter(branding)}</td></tr>
  </table>
</td></tr>
</table>
</body></html>`;
}

// ─── Template: Announcement ───────────────────────────────────────────────────

function buildAnnouncement(branding: CompanyBranding, bodyHtml: string): string {
  const { primary_color } = branding;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#f0ebe1;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f0ebe1;padding:24px 0;">
<tr><td>
  <table width="600" cellpadding="0" cellspacing="0" align="center" style="max-width:600px;width:100%;background:#ffffff;border-radius:10px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.10);">
    <tr><td style="background:${primary_color};padding:40px 32px 36px;text-align:center;">
      ${logoBlock(branding, "#ffffff")}
      <div style="margin-top:16px;width:48px;height:3px;background:rgba(255,255,255,0.5);margin-left:auto;margin-right:auto;border-radius:2px;"></div>
    </td></tr>
    <tr><td style="padding:36px 36px 28px;color:#1a1a1a;font-size:15px;line-height:1.8;border-left:4px solid ${primary_color};">${bodyHtml}</td></tr>
    <tr><td>${mandatoryFooter(branding)}</td></tr>
  </table>
</td></tr>
</table>
</body></html>`;
}

// ─── Template: Minimal ────────────────────────────────────────────────────────

function buildMinimal(branding: CompanyBranding, bodyHtml: string): string {
  const { primary_color, footer_company_name } = branding;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 0;">
<tr><td>
  <table width="560" cellpadding="0" cellspacing="0" align="center" style="max-width:560px;width:100%;">
    <tr><td style="padding-bottom:20px;border-bottom:2px solid ${primary_color};">
      <span style="font-size:13px;font-weight:bold;color:${primary_color};letter-spacing:0.08em;text-transform:uppercase;">${footer_company_name ?? "Veltron Partners"}</span>
    </td></tr>
    <tr><td style="padding:28px 0;color:#1a1a1a;font-size:15px;line-height:1.8;">${bodyHtml}</td></tr>
    <tr><td style="border-top:1px solid #e0e0e0;">${mandatoryFooter(branding)}</td></tr>
  </table>
</td></tr>
</table>
</body></html>`;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/** Build a fully branded email.
 *  `content.isHtml = true` passes the body through as-is; otherwise newlines → <br/>. */
export function buildBrandedEmailHtml(
  branding: CompanyBranding,
  content: { body: string; isHtml?: boolean },
  style: TemplateStyle = "standard",
): string {
  const bodyHtml = content.isHtml ? content.body : content.body.replace(/\n/g, "<br/>");
  switch (style) {
    case "formal":       return buildFormal(branding, bodyHtml);
    case "announcement": return buildAnnouncement(branding, bodyHtml);
    case "minimal":      return buildMinimal(branding, bodyHtml);
    default:             return buildStandard(branding, bodyHtml);
  }
}

/** For external (non-internal) emails: always wrap in the branded template even
 *  when no template is explicitly selected. Uses "standard" style as the fallback. */
export function buildExternalEmailHtml(
  branding: CompanyBranding,
  content: { body: string; isHtml?: boolean; senderName?: string; senderEmail?: string },
  style: TemplateStyle = "standard",
): string {
  return buildBrandedEmailHtml(branding, content, style);
}

/** Simple internal-staff signature block (no branded footer). */
export function buildInternalEmailHtml(
  body: string,
  senderName: string,
  senderEmail: string,
  isHtml = false,
): string {
  const bodyHtml = isHtml ? body : body.replace(/\n/g, "<br/>");
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.7;color:#1a1a1a;">
${bodyHtml}
<br/><br/>
<div style="border-top:1px solid #e0e0e0;padding-top:10px;font-size:12px;color:#666;">
  ${senderName}<br/>Veltron Partners Limited<br/>${senderEmail}
</div>
</div>`;
}

/** Append the branding SMS/WhatsApp signature to plain-text messages. */
export function appendSmsSignature(message: string, signature: string | null): string {
  if (!signature) return message;
  return `${message}\n\n— ${signature}`;
}
