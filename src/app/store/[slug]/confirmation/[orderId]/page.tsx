"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { OrderCard, type OrderView } from "@/components/orders/OrderCard";

export default function ConfirmationPage({ params }: { params: { slug: string; orderId: string } }) {
  return (
    <Suspense fallback={null}>
      <ConfirmationContent params={params} />
    </Suspense>
  );
}

function ConfirmationContent({ params }: { params: { slug: string; orderId: string } }) {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? undefined;
  const [order, setOrder] = useState<OrderView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const url = token ? `/api/orders/${params.orderId}?token=${token}` : `/api/orders/${params.orderId}`;
    fetch(url)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error);
        setOrder(data.order);
      })
      .catch((e) => setError(e.message));
  }, [params.orderId, token]);

  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <div className="text-center mb-6">
        <div className="mx-auto mb-3 h-14 w-14 rounded-full bg-green-100 flex items-center justify-center text-2xl">✓</div>
        <h1 className="text-xl font-bold">Order confirmed</h1>
        <p className="text-sm text-slate-500">You'll pay the merchant directly at pickup or delivery.</p>
      </div>

      {error && <p className="text-sm text-red-600 text-center">{error}</p>}
      {order && <OrderCard order={order} token={token} />}

      {token && (
        <p className="text-xs text-slate-400 mt-4 text-center">
          Save this link to track or cancel your order later:{" "}
          <span className="font-mono break-all">
            /orders/track?orderId={params.orderId}&token={token}
          </span>
        </p>
      )}

      <div className="mt-6 flex justify-center gap-4 text-sm">
        <Link href={`/store/${params.slug}`} className="text-brand-600 font-medium">
          Back to store
        </Link>
        <Link href="/orders" className="text-slate-400">
          My orders
        </Link>
      </div>
    </main>
  );
}
