"use client";

import { useEffect, useState } from "react";
import { useSession, signIn } from "next-auth/react";
import Link from "next/link";
import { OrderCard, type OrderView } from "@/components/orders/OrderCard";
import { PushSubscribeButton } from "@/components/PushSubscribeButton";

export default function MyOrdersPage() {
  const { data: session, status } = useSession();
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/orders/mine")
      .then((r) => r.json())
      .then((d) => setOrders(d.orders ?? []))
      .finally(() => setLoading(false));
  }, [status]);

  if (status === "loading") return null;

  if (status === "unauthenticated") {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="mb-4 text-slate-500">Sign in to see your order history.</p>
        <button className="btn-primary" onClick={() => signIn()}>
          Sign in
        </button>
        <p className="mt-4 text-sm">
          <Link href="/orders/track" className="text-brand-600">
            Track a guest order instead
          </Link>
        </p>
      </main>
    );
  }

  const now = new Date();
  const upcoming = orders.filter((o) => new Date(o.fulfilmentDate) >= now && o.fulfilmentStatus === "CONFIRMED");
  const past = orders.filter((o) => !(new Date(o.fulfilmentDate) >= now && o.fulfilmentStatus === "CONFIRMED"));

  return (
    <main className="mx-auto max-w-md px-4 py-6 pb-16">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold">My orders</h1>
        <PushSubscribeButton />
      </div>
      {loading && <p className="text-slate-400 text-sm">Loading...</p>}

      {!loading && orders.length === 0 && <p className="text-slate-400 text-sm">No orders yet.</p>}

      {upcoming.length > 0 && (
        <section className="mb-6">
          <h2 className="text-sm font-semibold text-slate-500 mb-2">Upcoming</h2>
          <div className="grid gap-3">
            {upcoming.map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
          </div>
        </section>
      )}

      {past.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-slate-500 mb-2">Past & cancelled</h2>
          <div className="grid gap-3">
            {past.map((o) => (
              <div key={o.id}>
                <OrderCard order={o} />
                {o.merchant && (
                  <Link href={`/store/${o.merchant.slug}`} className="text-xs text-brand-600 mt-1 inline-block">
                    Reorder from {o.merchant.name} →
                  </Link>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
