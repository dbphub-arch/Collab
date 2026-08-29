"use client";

import { useEffect, useState } from "react";

type OrderRow = {
  id: string;
  customerName: string;
  customerPhone: string;
  fulfilmentType: "PICKUP" | "DELIVERY";
  deliveryAddress: string | null;
  fulfilmentDate: string;
  timeSlot: { startTime: string; endTime: string };
  referenceTotal: number | string;
  paymentStatus: "UNPAID" | "PAID_CASH" | "PAID_CARD";
  fulfilmentStatus: "CONFIRMED" | "PICKED_UP" | "DELIVERED" | "NO_SHOW" | "CANCELLED";
  items: { productName: string; quantity: number }[];
};

export default function MerchantOrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [filters, setFilters] = useState({ date: "", fulfilmentStatus: "", paymentStatus: "", fulfilmentType: "" });

  function reload() {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => v && qs.set(k, v));
    fetch(`/api/merchant/orders?${qs.toString()}`)
      .then((r) => r.json())
      .then((d) => setOrders(d.orders ?? []));
  }

  useEffect(reload, [filters]);

  async function updateOrder(id: string, data: Partial<Pick<OrderRow, "paymentStatus" | "fulfilmentStatus">>) {
    await fetch(`/api/merchant/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    reload();
  }

  return (
    <main className="grid gap-4">
      <h1 className="text-xl font-bold">Orders</h1>

      <div className="card p-4 flex flex-wrap gap-3">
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

      <div className="grid gap-3">
        {orders.map((o) => (
          <div key={o.id} className="card p-4">
            <div className="flex justify-between items-start">
              <div>
                <p className="font-mono text-xs text-slate-400">#{o.id}</p>
                <p className="font-semibold">{o.customerName} · {o.customerPhone}</p>
                <p className="text-sm text-slate-500">
                  {new Date(o.fulfilmentDate).toLocaleDateString()} · {o.timeSlot.startTime}–{o.timeSlot.endTime} · {o.fulfilmentType}
                </p>
                {o.deliveryAddress && <p className="text-xs text-slate-400">{o.deliveryAddress}</p>}
                <ul className="text-sm text-slate-600 mt-1">
                  {o.items.map((i, idx) => (
                    <li key={idx}>
                      {i.quantity} × {i.productName}
                    </li>
                  ))}
                </ul>
              </div>
              <p className="font-semibold">${Number(o.referenceTotal).toFixed(2)}</p>
            </div>

            <div className="flex flex-wrap gap-2 mt-3">
              <span className="badge bg-slate-100">{o.paymentStatus}</span>
              <span className="badge bg-slate-100">{o.fulfilmentStatus}</span>
            </div>

            {o.fulfilmentStatus !== "CANCELLED" && (
              <div className="flex flex-wrap gap-2 mt-3">
                {o.paymentStatus === "UNPAID" && (
                  <>
                    <button className="btn-secondary text-xs px-3 py-1.5" onClick={() => updateOrder(o.id, { paymentStatus: "PAID_CASH" })}>
                      Mark paid (cash)
                    </button>
                    <button className="btn-secondary text-xs px-3 py-1.5" onClick={() => updateOrder(o.id, { paymentStatus: "PAID_CARD" })}>
                      Mark paid (card)
                    </button>
                  </>
                )}
                {o.fulfilmentStatus === "CONFIRMED" && (
                  <>
                    <button
                      className="btn-secondary text-xs px-3 py-1.5"
                      onClick={() => updateOrder(o.id, { fulfilmentStatus: o.fulfilmentType === "PICKUP" ? "PICKED_UP" : "DELIVERED" })}
                    >
                      Mark {o.fulfilmentType === "PICKUP" ? "picked up" : "delivered"}
                    </button>
                    <button className="btn-secondary text-xs px-3 py-1.5" onClick={() => updateOrder(o.id, { fulfilmentStatus: "NO_SHOW" })}>
                      Mark no-show
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        ))}
        {orders.length === 0 && <p className="text-slate-400 text-sm">No orders match these filters.</p>}
      </div>
    </main>
  );
}
