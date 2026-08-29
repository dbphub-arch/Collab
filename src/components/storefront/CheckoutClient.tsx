"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useCart } from "@/lib/useCart";
import { FulfilmentType } from "@prisma/client";

type MerchantInfo = {
  slug: string;
  name: string;
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  deliveryNotes: string | null;
};

type DateOption = { date: string; slotsAvailable: number };
type SlotOption = { id: string; startTime: string; endTime: string; remaining: number; soldOut: boolean; orderable: boolean };

export function CheckoutClient({ merchant }: { merchant: MerchantInfo }) {
  const router = useRouter();
  const { data: session } = useSession();
  const cart = useCart(merchant.slug);

  const bothEnabled = merchant.pickupEnabled && merchant.deliveryEnabled;
  const [fulfilmentType, setFulfilmentType] = useState<FulfilmentType>(
    merchant.pickupEnabled ? "PICKUP" : "DELIVERY"
  );
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [dates, setDates] = useState<DateOption[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<SlotOption[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [loadingDates, setLoadingDates] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session?.user) {
      setName(session.user.name ?? "");
      setEmail(session.user.email ?? "");
    }
  }, [session]);

  useEffect(() => {
    setLoadingDates(true);
    setSelectedDate(null);
    setSelectedSlot(null);
    fetch(`/api/merchants/${merchant.slug}/dates`)
      .then((r) => r.json())
      .then((d) => setDates(d.dates ?? []))
      .finally(() => setLoadingDates(false));
  }, [merchant.slug, fulfilmentType]);

  useEffect(() => {
    if (!selectedDate) {
      setSlots([]);
      return;
    }
    setLoadingSlots(true);
    setSelectedSlot(null);
    fetch(`/api/merchants/${merchant.slug}/slots?date=${selectedDate}`)
      .then((r) => r.json())
      .then((d) => setSlots(d.slots ?? []))
      .finally(() => setLoadingSlots(false));
  }, [merchant.slug, selectedDate]);

  if (cart.items.length === 0) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-slate-500 mb-4">Your cart is empty.</p>
        <Link href={`/store/${merchant.slug}`} className="btn-primary">
          Back to store
        </Link>
      </main>
    );
  }

  const canSubmit =
    selectedSlot &&
    name.trim() &&
    phone.trim() &&
    (fulfilmentType === "PICKUP" || deliveryAddress.trim().length >= 5);

  async function placeOrder() {
    if (!canSubmit || !selectedDate || !selectedSlot) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchantSlug: merchant.slug,
          items: cart.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          fulfilmentType,
          deliveryAddress: fulfilmentType === "DELIVERY" ? deliveryAddress : undefined,
          date: selectedDate,
          timeSlotId: selectedSlot,
          customerName: name,
          customerPhone: phone,
          customerEmail: email || undefined,
          notes: notes || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not place order");
      cart.clear();
      router.push(`/store/${merchant.slug}/confirmation/${data.orderId}?token=${data.guestToken}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-6 pb-32">
      <Link href={`/store/${merchant.slug}`} className="text-sm text-slate-400">
        ← Back to store
      </Link>
      <h1 className="text-xl font-bold mt-2 mb-5">Checkout — {merchant.name}</h1>

      {bothEnabled && (
        <section className="mb-6">
          <h2 className="label">Fulfilment</h2>
          <div className="grid grid-cols-2 gap-2">
            <button
              className={`btn ${fulfilmentType === "PICKUP" ? "bg-brand-600 text-white" : "bg-slate-100"}`}
              onClick={() => setFulfilmentType("PICKUP")}
            >
              Pickup
            </button>
            <button
              className={`btn ${fulfilmentType === "DELIVERY" ? "bg-brand-600 text-white" : "bg-slate-100"}`}
              onClick={() => setFulfilmentType("DELIVERY")}
            >
              Delivery
            </button>
          </div>
        </section>
      )}

      <section className="mb-6">
        <h2 className="label">Date</h2>
        {loadingDates ? (
          <p className="text-sm text-slate-400">Loading dates...</p>
        ) : dates.length === 0 ? (
          <p className="text-sm text-red-500">No upcoming dates available right now.</p>
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {dates.map((d) => (
              <button
                key={d.date}
                onClick={() => setSelectedDate(d.date)}
                className={`shrink-0 rounded-xl px-4 py-2 text-sm border ${selectedDate === d.date ? "bg-brand-600 text-white border-brand-600" : "bg-white border-slate-200"}`}
              >
                {new Date(d.date + "T00:00:00Z").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
              </button>
            ))}
          </div>
        )}
      </section>

      {selectedDate && (
        <section className="mb-6">
          <h2 className="label">Time slot</h2>
          {loadingSlots ? (
            <p className="text-sm text-slate-400">Loading slots...</p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {slots.map((s) => (
                <button
                  key={s.id}
                  disabled={!s.orderable}
                  onClick={() => setSelectedSlot(s.id)}
                  className={`btn text-sm ${selectedSlot === s.id ? "bg-brand-600 text-white" : s.orderable ? "bg-slate-100" : "bg-slate-50 text-slate-300 line-through"}`}
                >
                  {s.startTime}–{s.endTime} {s.soldOut && "· SOLD OUT"}
                </button>
              ))}
              {slots.length === 0 && <p className="text-sm text-slate-400 col-span-2">No slots for this date.</p>}
            </div>
          )}
        </section>
      )}

      {fulfilmentType === "DELIVERY" && (
        <section className="mb-6">
          <h2 className="label">Delivery address</h2>
          <textarea
            className="input"
            rows={2}
            value={deliveryAddress}
            onChange={(e) => setDeliveryAddress(e.target.value)}
            placeholder="Street, building, area..."
          />
          {merchant.deliveryNotes && <p className="text-xs text-slate-400 mt-1">{merchant.deliveryNotes}</p>}
        </section>
      )}

      <section className="mb-6 grid gap-3">
        <h2 className="label">Your details</h2>
        <input className="input" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="input" placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <input className="input" placeholder="Email (optional)" value={email} onChange={(e) => setEmail(e.target.value)} />
        <textarea className="input" rows={2} placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </section>

      <section className="mb-6 card p-4">
        <h2 className="font-semibold mb-2">Order summary</h2>
        {cart.items.map((i) => (
          <div key={i.productId} className="flex justify-between text-sm py-1">
            <span>
              {i.quantity} × {i.name}
            </span>
            <span>${(i.price * i.quantity).toFixed(2)}</span>
          </div>
        ))}
        <div className="flex justify-between font-semibold border-t border-slate-100 mt-2 pt-2">
          <span>Reference total</span>
          <span>${cart.total.toFixed(2)}</span>
        </div>
        <p className="text-xs text-slate-400 mt-2">
          You can cancel this order any time before it's picked up or delivered, directly from your order
          history. Payment is collected by the merchant at pickup or delivery, not through this app.
        </p>
      </section>

      {error && <p className="text-sm text-red-600 mb-3">{error}</p>}

      <div className="fixed bottom-0 inset-x-0 border-t border-slate-200 bg-white p-3">
        <div className="mx-auto max-w-md">
          <button className="btn-primary w-full" disabled={!canSubmit || submitting} onClick={placeOrder}>
            {submitting ? "Placing order..." : "Place order — no payment now"}
          </button>
        </div>
      </div>
    </main>
  );
}
