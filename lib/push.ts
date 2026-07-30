import "server-only";
import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";

webpush.setVapidDetails(
  process.env.VAPID_SUBJECT!,
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!,
);

export async function sendPushToUser(
  userId: string,
  payload: { title: string; body?: string; link?: string },
) {
  const admin = createAdminClient();
  const [{ data: subscriptions }, { data: profile }] = await Promise.all([
    admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId),
    admin.from("staff_profiles").select("push_token").eq("user_id", userId).maybeSingle(),
  ]);

  const webPushes = (subscriptions ?? []).map(async (sub) => {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        JSON.stringify(payload),
      );
    } catch (error) {
      // 404/410 means the browser unsubscribed or the subscription expired
      // — clean it up so we stop trying (and stop accumulating dead rows).
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await admin.from("push_subscriptions").delete().eq("id", sub.id);
      } else {
        console.error("Failed to send push notification", error);
      }
    }
  });

  // Also reach the native mobile app, if this user has it installed — same
  // fan-out point every business event in the portal already calls, so this
  // covers both channels without touching any call site.
  const expoPush = profile?.push_token
    ? sendExpoPush(admin, userId, profile.push_token, payload)
    : Promise.resolve();

  await Promise.all([...webPushes, expoPush]);
}

async function sendExpoPush(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  token: string,
  payload: { title: string; body?: string; link?: string },
) {
  try {
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        to: token,
        title: payload.title,
        body: payload.body,
        data: { link: payload.link },
        sound: "default",
      }),
    });
    const result = await response.json();
    const ticket = result?.data ?? result;
    if (ticket?.status === "error") {
      // DeviceNotRegistered means the app was uninstalled or the token expired
      // — clear it so we stop trying against a dead token.
      if (ticket.details?.error === "DeviceNotRegistered") {
        await admin.from("staff_profiles").update({ push_token: null }).eq("user_id", userId);
      } else {
        console.error("Failed to send Expo push notification", ticket);
      }
    }
  } catch (error) {
    console.error("Failed to send Expo push notification", error);
  }
}
