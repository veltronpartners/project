"use client";

import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { savePushSubscription } from "@/app/(portal)/notifications-actions";

const DISMISSED_KEY = "veltron-push-prompt-dismissed";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}

export function PushNotificationPrompt() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    if (!supported) return;
    if (Notification.permission !== "default") return;
    if (localStorage.getItem(DISMISSED_KEY)) return;
    setVisible(true);
  }, []);

  async function enable() {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setVisible(false);
      return;
    }

    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
    });
    await savePushSubscription(subscription.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } });
    setVisible(false);
  }

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, "1");
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="fixed inset-x-4 bottom-24 z-30 flex items-center gap-3 rounded-2xl bg-veltron-charcoal p-4 text-white shadow-lg lg:inset-x-auto lg:bottom-4 lg:right-4 lg:w-96">
      <Bell className="h-5 w-5 shrink-0 text-veltron-gold" />
      <p className="flex-1 text-sm">Turn on notifications to hear about updates the moment they happen.</p>
      <Button size="sm" onClick={enable} className="shrink-0 bg-veltron-gold text-veltron-charcoal hover:opacity-90">
        Enable
      </Button>
      <button onClick={dismiss} aria-label="Dismiss" className="shrink-0 text-white/60 hover:text-white">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
