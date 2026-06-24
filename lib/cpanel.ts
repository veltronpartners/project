import "server-only";

const CPANEL_HOST = process.env.CPANEL_HOST!;
const CPANEL_USERNAME = process.env.CPANEL_USERNAME!;
const CPANEL_API_TOKEN = process.env.CPANEL_API_TOKEN!;
const MAIL_DOMAIN = process.env.CPANEL_MAIL_DOMAIN!;

type UapiResult<T> = {
  status: 0 | 1;
  errors: string[] | null;
  data: T;
};

async function callUapi<T = unknown>(
  module: string,
  func: string,
  params: Record<string, string | number>,
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const body = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));

  const response = await fetch(`https://${CPANEL_HOST}:2083/execute/${module}/${func}`, {
    method: "POST",
    headers: {
      Authorization: `cpanel ${CPANEL_USERNAME}:${CPANEL_API_TOKEN}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  if (!response.ok) {
    return { ok: false, error: `cPanel API returned HTTP ${response.status}` };
  }

  const result = (await response.json()) as UapiResult<T>;
  if (result.status !== 1) {
    return { ok: false, error: result.errors?.join("; ") ?? "Unknown cPanel API error" };
  }
  return { ok: true, data: result.data };
}

/** Splits "john.doe@veltronpartners.com" into the local part cPanel's Email
 * module expects ("john.doe") plus the configured mail domain. */
function localPart(email: string): string {
  return email.split("@")[0];
}

export async function mailboxExists(email: string): Promise<boolean> {
  const result = await callUapi<{ email: string }[]>("Email", "list_pops", { domain: MAIL_DOMAIN });
  if (!result.ok) return false;
  return result.data.some((m) => m.email === email);
}

export async function createMailbox(
  email: string,
  password: string,
  quotaMB = 1024,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const result = await callUapi("Email", "add_pop", {
    email: localPart(email),
    password,
    domain: MAIL_DOMAIN,
    quota: quotaMB,
  });
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true };
}

export async function setMailboxPassword(
  email: string,
  newPassword: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const result = await callUapi("Email", "passwd_pop", {
    email: localPart(email),
    password: newPassword,
    domain: MAIL_DOMAIN,
  });
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true };
}

export async function deleteMailbox(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const result = await callUapi("Email", "delete_pop", {
    email: localPart(email),
    domain: MAIL_DOMAIN,
  });
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true };
}
