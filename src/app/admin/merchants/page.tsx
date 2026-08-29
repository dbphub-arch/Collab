"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type MerchantRow = {
  id: string;
  name: string;
  slug: string;
  status: "PENDING" | "ACTIVE" | "SUSPENDED";
  location: string | null;
  _count: { orders: number; products: number };
};

const statusColor: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  ACTIVE: "bg-green-100 text-green-700",
  SUSPENDED: "bg-red-100 text-red-700",
};

export default function AdminMerchantsPage() {
  const [merchants, setMerchants] = useState<MerchantRow[]>([]);
  const [q, setQ] = useState("");

  function reload() {
    fetch(`/api/admin/merchants?q=${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .then((d) => setMerchants(d.merchants ?? []));
  }
  useEffect(reload, [q]);

  async function setStatus(id: string, status: string) {
    await fetch(`/api/admin/merchants/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    reload();
  }

  return (
    <main className="grid gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Merchants</h1>
        <input className="input w-64" placeholder="Search merchants..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="grid gap-3">
        {merchants.map((m) => (
          <div key={m.id} className="card p-4 flex items-center justify-between flex-wrap gap-3">
            <div>
              <Link href={`/store/${m.slug}`} className="font-semibold hover:underline">
                {m.name}
              </Link>
              <p className="text-sm text-slate-500">
                {m.location ?? "No location set"} · {m._count.products} products · {m._count.orders} orders
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`badge ${statusColor[m.status]}`}>{m.status}</span>
              {m.status !== "ACTIVE" && (
                <button className="btn-secondary text-xs px-3 py-1.5" onClick={() => setStatus(m.id, "ACTIVE")}>
                  Activate
                </button>
              )}
              {m.status !== "SUSPENDED" && (
                <button className="btn-secondary text-xs px-3 py-1.5" onClick={() => setStatus(m.id, "SUSPENDED")}>
                  Suspend
                </button>
              )}
              <Link href={`/admin/merchants/${m.id}`} className="btn-secondary text-xs px-3 py-1.5">
                View
              </Link>
            </div>
          </div>
        ))}
        {merchants.length === 0 && <p className="text-slate-400 text-sm">No merchants found.</p>}
      </div>
    </main>
  );
}
