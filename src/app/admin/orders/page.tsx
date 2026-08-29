"use client";

import { useEffect, useState } from "react";

type OrderRow = {
  id: string;
  merchant: { name: string; slug: string };
  customerName: string;
  fulfilmentType: "PICKUP" | "DELIVERY";
  fulfilmentDate: string;
  paymentStatus: string;
  fulfilmentStatus: string;
  referenceTotal: number | string;
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [filters, setFilters] = useState({ q: "", date: "", fulfilmentType: "", paymentStatus: "", fulfilmentStatus: "" });

  function query() {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => v && qs.set(k, v));
    return qs;
  }

  useEffect(() => {
    fetch(`/api/admin/orders?${query().toString()}`)
      .then((r) => r.json())
      .then((d) => setOrders(d.orders ?? []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  function exportCsv() {
    const qs = query();
    qs.set("format", "csv");
    window.location.href = `/api/admin/orders?${qs.toString()}`;
  }

  return (
    <main className="grid gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Orders</h1>
        <button className="btn-secondary text-sm px-4 py-2" onClick={exportCsv}>
          Export CSV
        </button>
      </div>

      <div className="card p-4 flex flex-wrap gap-3">
        <input className="input w-auto" placeholder="Search customer/order id" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
        <input className="input w-auto" type="date" value={filters.date} onChange={(e) => setFilters({ ...filters, date: e.target.value })} />
        <select className="input w-auto" value={filters.fulfilmentType} onChange={(e) => setFilters({ ...filters, fulfilmentType: e.target.value })}>
          <option value="">Any fulfilment</option>
          <option value="PICKUP">Pickup</option>
          <option value="DELIVERY">Delivery</option>
        </select>
        <select className="input w-auto" value={filters.paymentStatus} onChange={(e) => setFilters({ ...filters, paymentStatus: e.target.value })}>
          <option value="">Any payment</option>
          <option value="UNPAID">Unpaid</option>
          <option value="PAID_CASH">Paid (cash)</option>
          <option value="PAID_CARD">Paid (card)</option>
        </select>
        <select className="input w-auto" value={filters.fulfilmentStatus} onChange={(e) => setFilters({ ...filters, fulfilmentStatus: e.target.value })}>
          <option value="">Any status</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="PICKED_UP">Picked up</option>
          <option value="DELIVERED">Delivered</option>
          <option value="NO_SHOW">No-show</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-400">
              <th className="py-2 pr-4">Order</th>
              <th className="py-2 pr-4">Merchant</th>
              <th className="py-2 pr-4">Customer</th>
              <th className="py-2 pr-4">Date</th>
              <th className="py-2 pr-4">Type</th>
              <th className="py-2 pr-4">Payment</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4">Total</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-t border-slate-100">
                <td className="py-2 pr-4 font-mono text-xs">{o.id.slice(0, 10)}</td>
                <td className="py-2 pr-4">{o.merchant.name}</td>
                <td className="py-2 pr-4">{o.customerName}</td>
                <td className="py-2 pr-4">{new Date(o.fulfilmentDate).toLocaleDateString()}</td>
                <td className="py-2 pr-4">{o.fulfilmentType}</td>
                <td className="py-2 pr-4">{o.paymentStatus}</td>
                <td className="py-2 pr-4">{o.fulfilmentStatus}</td>
                <td className="py-2 pr-4">${Number(o.referenceTotal).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {orders.length === 0 && <p className="text-slate-400 text-sm py-4">No orders match these filters.</p>}
      </div>
    </main>
  );
}
