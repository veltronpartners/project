import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
config({ path: ".env.local" });

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const BASE = "https://veltron-partners.vercel.app";
const PASSWORD = "ScreenshotDemo2026!";

async function main() {
  console.log("Setting up demo director...");
  const { data: created } = await admin.auth.admin.createUser({ email: "emailgen-e2e-director@veltronpartners.com", password: PASSWORD, email_confirm: true });
  await admin.from("users").insert({ id: created.user.id, email: "emailgen-e2e-director@veltronpartners.com", full_name: "EmailGen Director", role: "director", is_active: true, two_factor_exempt: true });
  await admin.from("staff_profiles").insert({ user_id: created.user.id, onboarding_complete: true });

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "emailgen-e2e-director@veltronpartners.com");
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard", { timeout: 15000 });

  console.log("Creating staff account via real UI (no email field, just contact_email)...");
  await page.goto(`${BASE}/settings/users`, { waitUntil: "networkidle" });
  await page.fill('input[name="full_name"]', "Jane Test Onboarding");
  await page.fill('input[name="contact_email"]', "connect@veltronpartners.com");
  await page.locator("#role").click();
  await page.getByRole("option", { name: "General Staff" }).click();
  await page.getByRole("button", { name: /Create account/ }).click();
  await page.waitForTimeout(3000);
  const bodyText = await page.locator("body").innerText();
  console.log("Error present:", bodyText.includes("failed") || bodyText.includes("Couldn't"));
  await page.screenshot({ path: "eg-1-after-create.png" });

  await browser.close();
}
main().catch((e) => { console.error("FAILED:", e.message); process.exit(1); });
