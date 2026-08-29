"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

/** Lets a signed-in user opt in to web push (order reminders, cancellation alerts, etc). */
export function PushSubscribeButton() {
  const { status } = useSession();
  const [state, setState] = useState<"idle" | "subscribing" | "done" | "error" | "unsupported">("idle");

  async function subscribe() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setState("unsupported");
      return;
    }
    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidKey) {
      setState("unsupported");
      return;
    }
    setState("subscribing");
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });
      const json = sub.toJSON();
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
      });
      setState("done");
    } catch {
      setState("error");
    }
  }

  if (status !== "authenticated") return null;
  if (state === "done") return <p className="text-xs text-green-600">Push notifications enabled.</p>;

  return (
    <button className="btn-secondary text-xs px-3 py-1.5" onClick={subscribe} disabled={state === "subscribing"}>
      {state === "subscribing" ? "Enabling..." : "Enable push notifications"}
    </button>
  );
}
