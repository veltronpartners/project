import { createClient } from "@/lib/supabase/server";

export type SocialLink = { label: string; url: string };

export type CompanyBranding = {
  logo_url: string | null;
  primary_color: string;
  footer_company_name: string | null;
  footer_address: string | null;
  footer_phone: string | null;
  footer_website: string | null;
  footer_email: string | null;
  footer_social_links: SocialLink[];
  sms_signature: string | null;
  footer_banner_url: string | null;
  footer_pdf_url: string | null;
  footer_pdf_label: string;
};

const DEFAULTS: CompanyBranding = {
  logo_url: null,
  primary_color: "#8B6914",
  footer_company_name: "Veltron Partners Limited",
  footer_address: null,
  footer_phone: null,
  footer_website: null,
  footer_email: "connect@veltronpartners.com",
  footer_social_links: [],
  sms_signature: null,
  footer_banner_url: null,
  footer_pdf_url: null,
  footer_pdf_label: "Company Profile",
};

export async function getCompanyBranding(): Promise<CompanyBranding> {
  const supabase = await createClient();
  const { data } = await supabase.from("company_branding").select("*").maybeSingle();
  if (!data) return DEFAULTS;
  return {
    logo_url: data.logo_url ?? null,
    primary_color: (data.primary_color as string) ?? DEFAULTS.primary_color,
    footer_company_name: data.footer_company_name ?? null,
    footer_address: data.footer_address ?? null,
    footer_phone: data.footer_phone ?? null,
    footer_website: data.footer_website ?? null,
    footer_email: data.footer_email ?? DEFAULTS.footer_email,
    footer_social_links: Array.isArray(data.footer_social_links) ? (data.footer_social_links as SocialLink[]) : [],
    sms_signature: data.sms_signature ?? null,
    footer_banner_url: data.footer_banner_url ?? null,
    footer_pdf_url: data.footer_pdf_url ?? null,
    footer_pdf_label: (data.footer_pdf_label as string) ?? DEFAULTS.footer_pdf_label,
  };
}
