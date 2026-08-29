"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function AdminCustomerDetailPage({ params }: { params: { id: string } }) {
  const [customer, setCustomer] = useState<any>(null);

  useEffect(() => {
    fetch(`/api/admin/customers/${params.id}`)
      .then((r) => r.json())
      .then((d) => setCustomer(d.customer));
  }, [params.id]);

  if (!customer) return <p className="text-slate-400 text-sm">Loading...</p>;

  return (
    <main className="grid gap-6">
      <div>
        <Link href="/admin/customers" className="text-sm text-slate-400">
          ← All customers
        </Link>
        <h1 className="text-xl font-bold mt-1">{customer.name}</h1>
        <p className="text-sm text-slate-500">{customer.email ?? "No email"} · {customer.phone ?? "No phone"}</p>
      </div>

      <div>
        <h2 className="font-semibold mb-2">Order history</h2>
        <div className="grid gap-2">
          {customer.orders.map((o: any) => (
            <div key={o.id} className="card p-3 flex justify-between text-sm">
              <span>
                {o.merchant.name} · {new Date(o.fulfilmentDate).toLocaleDateString()}
              </span>
              <span className="text-slate-500">
                {o.paymentStatus} · {o.fulfilmentStatus}
              </span>
            </div>
          ))}
          {customer.orders.length === 0 && <p className="text-slate-400 text-sm">No orders yet.</p>}
        </div>
      </div>
    </main>
  );
}
