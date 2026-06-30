import { createClient } from "@/lib/supabase/server";

export type SocialLink = { label: string; url: string };

export type CompanyBranding = {
  logo_url: string | null;
  primary_color: string;
  footer_company_name: string | null;
  footer_address: string | null;
  footer_phone: string | null;
  footer_website: string | null;
  footer_social_links: SocialLink[];
  sms_signature: string | null;
};

const DEFAULTS: CompanyBranding = {
  logo_url: null,
  primary_color: "#8B6914",
  footer_company_name: "Veltron Partners Limited",
  footer_address: null,
  footer_phone: null,
  footer_website: null,
  footer_social_links: [],
  sms_signature: null,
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
    footer_social_links: Array.isArray(data.footer_social_links) ? (data.footer_social_links as SocialLink[]) : [],
    sms_signature: data.sms_signature ?? null,
  };
}
