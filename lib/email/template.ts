import type { CompanyBranding } from "@/lib/branding";

/** Wraps plain-text (newlines converted to <br/>) or already-HTML body
 *  in a branded email table layout. Safe to call on every outbound email
 *  when the sender opts in or for all bulk campaigns. */
export function buildBrandedEmailHtml(
  branding: CompanyBranding,
  content: { body: string; isHtml?: boolean },
): string {
  const { logo_url, primary_color, footer_company_name, footer_address, footer_phone, footer_website, footer_social_links } = branding;

  const bodyHtml = content.isHtml ? content.body : content.body.replace(/\n/g, "<br/>");

  const logoHtml = logo_url
    ? `<img src="${logo_url}" alt="${footer_company_name ?? "Company"}" style="max-height:60px;max-width:220px;object-fit:contain;display:block;margin:0 auto;" />`
    : `<span style="font-size:22px;font-weight:bold;color:#ffffff;letter-spacing:0.05em;">${footer_company_name ?? "Veltron Partners"}</span>`;

  const footerParts = [
    footer_company_name ? `<strong>${footer_company_name}</strong>` : null,
    footer_address,
    footer_phone,
    footer_website
      ? `<a href="${footer_website}" style="color:${primary_color};text-decoration:none;">${footer_website}</a>`
      : null,
  ].filter((p): p is string => Boolean(p));

  const socialHtml =
    footer_social_links.length > 0
      ? `<div style="margin-top:10px;">${footer_social_links
          .map(
            ({ label, url }) =>
              `<a href="${url}" style="color:${primary_color};text-decoration:none;margin:0 6px;">${label}</a>`,
          )
          .join("")}</div>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
  <title>Email</title>
</head>
<body style="margin:0;padding:0;background:#f2f2f2;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#f2f2f2;padding:24px 0;">
    <tr><td>
      <table width="600" cellpadding="0" cellspacing="0" role="presentation" align="center"
             style="max-width:600px;width:100%;background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">
        <!-- Header / logo bar -->
        <tr>
          <td style="background:${primary_color};padding:28px 32px;text-align:center;">
            ${logoHtml}
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:36px 32px;color:#1a1a1a;font-size:15px;line-height:1.7;">
            ${bodyHtml}
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="background:#f8f8f8;border-top:1px solid #e8e0d0;padding:20px 32px;text-align:center;font-size:12px;color:#888888;line-height:1.6;">
            ${footerParts.join("<br/>")}
            ${socialHtml}
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/** Append the branding SMS/WhatsApp signature to plain-text messages. */
export function appendSmsSignature(message: string, signature: string | null): string {
  if (!signature) return message;
  return `${message}\n\n— ${signature}`;
}
