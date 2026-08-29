"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type CustomerRow = { id: string; name: string; email: string | null; phone: string | null; _count: { orders: number } };

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [q, setQ] = useState("");

  useEffect(() => {
    fetch(`/api/admin/customers?q=${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .then((d) => setCustomers(d.customers ?? []));
  }, [q]);

  return (
    <main className="grid gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Customers</h1>
        <input className="input w-64" placeholder="Search customers..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="grid gap-2">
        {customers.map((c) => (
          <Link key={c.id} href={`/admin/customers/${c.id}`} className="card p-3 flex justify-between text-sm hover:shadow-md transition">
            <span>
              {c.name} · {c.email ?? c.phone ?? "—"}
            </span>
            <span className="text-slate-500">{c._count.orders} orders</span>
          </Link>
        ))}
        {customers.length === 0 && <p className="text-slate-400 text-sm">No customers found.</p>}
      </div>
    </main>
  );
}
