"use client";

import { useState } from "react";

export type OrderView = {
  id: string;
  guestToken?: string;
  merchant?: { name: string; slug: string } | null;
  customerName: string;
  customerPhone: string;
  fulfilmentType: "PICKUP" | "DELIVERY";
  deliveryAddress: string | null;
  fulfilmentDate: string;
  timeSlot: { startTime: string; endTime: string };
  referenceTotal: number | string;
  paymentStatus: "UNPAID" | "PAID_CASH" | "PAID_CARD";
  fulfilmentStatus: "CONFIRMED" | "PICKED_UP" | "DELIVERED" | "NO_SHOW" | "CANCELLED";
  items: { productName: string; quantity: number; lineTotal: number | string }[];
  notes?: string | null;
};

const paymentLabel: Record<string, string> = { UNPAID: "Unpaid", PAID_CASH: "Paid (cash)", PAID_CARD: "Paid (card)" };
const paymentColor: Record<string, string> = {
  UNPAID: "bg-amber-100 text-amber-700",
  PAID_CASH: "bg-green-100 text-green-700",
  PAID_CARD: "bg-green-100 text-green-700",
};
const fulfilmentLabel: Record<string, string> = {
  CONFIRMED: "Confirmed",
  PICKED_UP: "Picked up",
  DELIVERED: "Delivered",
  NO_SHOW: "No-show",
  CANCELLED: "Cancelled",
};
const fulfilmentColor: Record<string, string> = {
  CONFIRMED: "bg-blue-100 text-blue-700",
  PICKED_UP: "bg-green-100 text-green-700",
  DELIVERED: "bg-green-100 text-green-700",
  NO_SHOW: "bg-slate-200 text-slate-600",
  CANCELLED: "bg-red-100 text-red-700",
};

export function OrderCard({ order, token, onCancelled }: { order: OrderView; token?: string; onCancelled?: () => void }) {
  const [cancelling, setCancelling] = useState(false);
  const [localStatus, setLocalStatus] = useState(order.fulfilmentStatus);
  const [error, setError] = useState<string | null>(null);

  const canCancel = localStatus === "CONFIRMED";

  async function cancel() {
    if (!confirm("Cancel this order? This can't be undone.")) return;
    setCancelling(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${order.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not cancel order");
      setLocalStatus("CANCELLED");
      onCancelled?.();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="card p-4">
      <div className="flex items-start justify-between">
        <div>
          {order.merchant && <p className="text-sm text-slate-400">{order.merchant.name}</p>}
          <p className="font-mono text-xs text-slate-400">#{order.id}</p>
          <p className="font-semibold">
            {new Date(order.fulfilmentDate).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} ·{" "}
            {order.timeSlot.startTime}–{order.timeSlot.endTime}
          </p>
          <p className="text-sm text-slate-500">{order.fulfilmentType === "PICKUP" ? "Pickup" : "Delivery"}</p>
        </div>
        <div className="flex flex-col gap-1 items-end">
          <span className={`badge ${paymentColor[order.paymentStatus]}`}>{paymentLabel[order.paymentStatus]}</span>
          <span className={`badge ${fulfilmentColor[localStatus]}`}>{fulfilmentLabel[localStatus]}</span>
        </div>
      </div>

      <ul className="mt-3 text-sm text-slate-600">
        {order.items.map((i, idx) => (
          <li key={idx} className="flex justify-between">
            <span>
              {i.quantity} × {i.productName}
            </span>
            <span>${Number(i.lineTotal).toFixed(2)}</span>
          </li>
        ))}
      </ul>
      <div className="flex justify-between font-medium mt-2 border-t border-slate-100 pt-2">
        <span>Reference total</span>
        <span>${Number(order.referenceTotal).toFixed(2)}</span>
      </div>

      {order.fulfilmentType === "DELIVERY" && order.deliveryAddress && (
        <p className="text-xs text-slate-400 mt-2">Deliver to: {order.deliveryAddress}</p>
      )}

      {error && <p className="text-sm text-red-600 mt-2">{error}</p>}

      {canCancel && (
        <button className="btn-danger w-full mt-3 text-sm py-2" disabled={cancelling} onClick={cancel}>
          {cancelling ? "Cancelling..." : "Cancel order"}
        </button>
      )}
    </div>
  );
}
