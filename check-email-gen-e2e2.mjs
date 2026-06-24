import { chromium } from "playwright";
import { ImapFlow } from "imapflow";

const BASE = "https://veltron-partners.vercel.app";
const GENERATED_LOGIN = "jane.onboarding@veltronpartners.com";
const CHOSEN_PASSWORD = "JaneOnboards2026!";

async function main() {
  console.log("1. Checking connect@ inbox for the onboarding email...");
  const client = new ImapFlow({
    host: "wghp7.wghservers.com",
    port: 993,
    secure: true,
    auth: { user: "connect@veltronpartners.com", pass: "Admin@2026" },
    logger: false,
  });
  await client.connect();
  const lock = await client.getMailboxLock("INBOX");
  let link = null;
  try {
    const messages = client.fetch({ seen: false }, { envelope: true, source: true });
    for await (const msg of messages) {
      const raw = msg.source.toString("utf8").replace(/=\r?\n/g, "").replace(/=3D/g, "=");
      if (raw.includes("staff-onboarding") && raw.includes("Jane Test Onboarding")) {
        const match = raw.match(/https?:\/\/[^\s"<]+\/staff-onboarding\/[a-f0-9]+/);
        if (match) link = match[0];
      }
    }
  } finally {
    lock.release();
  }
  await client.logout();
  console.log("   Found:", !!link);
  if (!link) return;

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 1400 } });
  await page.goto(link, { waitUntil: "networkidle" });
  const pageText = await page.locator("body").innerText();
  console.log("2. Page shows generated login email:", pageText.includes(GENERATED_LOGIN));
  await page.screenshot({ path: "eg-2-form.png", fullPage: true });

  await page.fill('input[name="phone"]', "+2348012345678");
  await page.fill('input[name="emergency_contact_name"]', "Jane Contact");
  await page.fill('input[name="emergency_contact_phone"]', "+2348099999999");
  await page.fill('input[name="password"]', CHOSEN_PASSWORD);
  await page.fill('input[name="confirm_password"]', CHOSEN_PASSWORD);
  await page.getByRole("button", { name: "Complete onboarding" }).click();
  await page.waitForTimeout(3000);
  const successText = await page.locator("body").innerText();
  console.log("3. Success shown:", successText.includes("all set"));
  console.log("4. Success screen shows generated login email:", successText.includes(GENERATED_LOGIN));
  await page.screenshot({ path: "eg-3-success.png", fullPage: true });
  await page.close();

  console.log("5. Logging in with the GENERATED company email + chosen password...");
  const loginPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await loginPage.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await loginPage.fill('input[name="email"]', GENERATED_LOGIN);
  await loginPage.fill('input[name="password"]', CHOSEN_PASSWORD);
  await loginPage.click('button[type="submit"]');
  await loginPage.waitForTimeout(3000);
  console.log("   URL after login:", loginPage.url());
  await loginPage.screenshot({ path: "eg-4-login-result.png" });
  await loginPage.close();

  await browser.close();
}
main().catch((e) => { console.error("FAILED:", e.message); process.exit(1); });
