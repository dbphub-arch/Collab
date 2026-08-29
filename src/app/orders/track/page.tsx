"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { OrderCard, type OrderView } from "@/components/orders/OrderCard";

export default function TrackOrderPage() {
  return (
    <Suspense fallback={null}>
      <TrackOrderForm />
    </Suspense>
  );
}

function TrackOrderForm() {
  const searchParams = useSearchParams();
  const [orderId, setOrderId] = useState(searchParams.get("orderId") ?? "");
  const [token, setToken] = useState(searchParams.get("token") ?? "");
  const [order, setOrder] = useState<OrderView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function lookup(e?: React.FormEvent) {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      const res = await fetch(`/api/orders/${orderId}?token=${token}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Order not found");
      setOrder(data.order);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (orderId && token) lookup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="text-xl font-bold mb-1">Track a guest order</h1>
      <p className="text-sm text-slate-500 mb-5">
        Use the order ID and access link from your confirmation email or page.
      </p>

      <form onSubmit={lookup} className="grid gap-3 mb-6">
        <div>
          <label className="label">Order ID</label>
          <input className="input" value={orderId} onChange={(e) => setOrderId(e.target.value)} required />
        </div>
        <div>
          <label className="label">Access token</label>
          <input className="input" value={token} onChange={(e) => setToken(e.target.value)} required />
        </div>
        <button className="btn-primary" disabled={loading} type="submit">
          {loading ? "Looking up..." : "Find order"}
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {order && <OrderCard order={order} token={token} />}
    </main>
  );
}
