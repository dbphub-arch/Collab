"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function AdminMerchantDetailPage({ params }: { params: { id: string } }) {
  const [merchant, setMerchant] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);

  useEffect(() => {
    fetch(`/api/admin/merchants/${params.id}`)
      .then((r) => r.json())
      .then((d) => setMerchant(d.merchant));
    fetch(`/api/admin/merchants/${params.id}/orders`)
      .then((r) => r.json())
      .then((d) => setOrders(d.orders ?? []));
  }, [params.id]);

  if (!merchant) return <p className="text-slate-400 text-sm">Loading...</p>;

  return (
    <main className="grid gap-6">
      <div>
        <Link href="/admin/merchants" className="text-sm text-slate-400">
          ← All merchants
        </Link>
        <h1 className="text-xl font-bold mt-1">{merchant.name}</h1>
        <p className="text-sm text-slate-500">
          <Link href={`/store/${merchant.slug}`} className="text-brand-600">
            /store/{merchant.slug}
          </Link>{" "}
          · {merchant.status} · {merchant._count.products} products · {merchant._count.orders} orders
        </p>
      </div>

      <div className="card p-4">
        <h2 className="font-semibold mb-2">Fulfilment settings</h2>
        <p className="text-sm text-slate-600">
          Pickup: {merchant.settings?.pickupEnabled ? "Enabled" : "Disabled"} · Delivery:{" "}
          {merchant.settings?.deliveryEnabled ? "Enabled" : "Disabled"}
        </p>
        {merchant.settings?.deliveryNotes && <p className="text-sm text-slate-400 mt-1">{merchant.settings.deliveryNotes}</p>}
      </div>

      <div>
        <h2 className="font-semibold mb-2">Recent orders</h2>
        <div className="grid gap-2">
          {orders.slice(0, 25).map((o) => (
            <div key={o.id} className="card p-3 flex justify-between text-sm">
              <span>
                #{o.id.slice(0, 8)} · {o.customerName} · {new Date(o.fulfilmentDate).toLocaleDateString()}
              </span>
              <span className="text-slate-500">
                {o.paymentStatus} · {o.fulfilmentStatus}
              </span>
            </div>
          ))}
          {orders.length === 0 && <p className="text-slate-400 text-sm">No orders yet.</p>}
        </div>
      </div>
    </main>
  );
}
