"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useCart } from "@/lib/useCart";

type Product = {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  price: number;
  categoryId: string | null;
  maxPerOrder: number | null;
};

type Merchant = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  brandColor: string | null;
  whatsapp: string | null;
  location: string | null;
  settings: { pickupEnabled: boolean; deliveryEnabled: boolean } | null;
  categories: { id: string; name: string }[];
  products: Product[];
};

export function StorefrontClient({ merchant }: { merchant: Merchant }) {
  const cart = useCart(merchant.slug);
  const [activeCategory, setActiveCategory] = useState<string | "all">("all");

  const filtered = useMemo(
    () =>
      activeCategory === "all"
        ? merchant.products
        : merchant.products.filter((p) => p.categoryId === activeCategory),
    [merchant.products, activeCategory]
  );

  return (
    <main className="pb-28">
      <div
        className="h-36 w-full bg-slate-200 bg-cover bg-center"
        style={{ backgroundImage: merchant.coverUrl ? `url(${merchant.coverUrl})` : undefined, backgroundColor: merchant.brandColor ?? undefined }}
      />
      <div className="mx-auto max-w-2xl px-4">
        <div className="-mt-8 flex items-end gap-4">
          <div
            className="h-16 w-16 rounded-2xl border-4 border-white bg-slate-100 bg-cover bg-center shadow"
            style={{ backgroundImage: merchant.logoUrl ? `url(${merchant.logoUrl})` : undefined }}
          />
          <div className="pb-1">
            <h1 className="text-xl font-bold">{merchant.name}</h1>
            {merchant.location && <p className="text-sm text-slate-500">{merchant.location}</p>}
          </div>
        </div>

        {merchant.description && <p className="mt-4 text-sm text-slate-600">{merchant.description}</p>}

        <div className="mt-3 flex gap-2 flex-wrap">
          {merchant.settings?.pickupEnabled && <span className="badge bg-brand-50 text-brand-700">Pickup available</span>}
          {merchant.settings?.deliveryEnabled && <span className="badge bg-brand-50 text-brand-700">Delivery available</span>}
          {merchant.whatsapp && (
            <a
              href={`https://wa.me/${merchant.whatsapp.replace(/\D/g, "")}`}
              target="_blank"
              className="badge bg-green-50 text-green-700"
            >
              WhatsApp
            </a>
          )}
        </div>

        {merchant.categories.length > 0 && (
          <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => setActiveCategory("all")}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium ${activeCategory === "all" ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600"}`}
            >
              All
            </button>
            {merchant.categories.map((c) => (
              <button
                key={c.id}
                onClick={() => setActiveCategory(c.id)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium ${activeCategory === c.id ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600"}`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}

        <ul className="mt-4 grid gap-3">
          {filtered.map((p) => {
            const inCart = cart.items.find((i) => i.productId === p.id);
            return (
              <li key={p.id} className="card flex gap-3 p-3">
                <div
                  className="h-20 w-20 shrink-0 rounded-xl bg-slate-100 bg-cover bg-center"
                  style={{ backgroundImage: p.imageUrl ? `url(${p.imageUrl})` : undefined }}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold truncate">{p.name}</p>
                  {p.description && <p className="text-sm text-slate-500 line-clamp-2">{p.description}</p>}
                  <div className="mt-1 flex items-center justify-between">
                    <span className="font-semibold text-brand-700">${p.price.toFixed(2)}</span>
                    {inCart ? (
                      <div className="flex items-center gap-2">
                        <button
                          className="h-8 w-8 rounded-full bg-slate-100 font-bold"
                          onClick={() => cart.updateQuantity(p.id, inCart.quantity - 1)}
                        >
                          −
                        </button>
                        <span className="w-5 text-center">{inCart.quantity}</span>
                        <button
                          className="h-8 w-8 rounded-full bg-slate-100 font-bold"
                          disabled={p.maxPerOrder != null && inCart.quantity >= p.maxPerOrder}
                          onClick={() => cart.updateQuantity(p.id, inCart.quantity + 1)}
                        >
                          +
                        </button>
                      </div>
                    ) : (
                      <button
                        className="btn-secondary px-4 py-1.5 text-sm"
                        onClick={() =>
                          cart.addItem({
                            productId: p.id,
                            name: p.name,
                            price: p.price,
                            imageUrl: p.imageUrl,
                            maxPerOrder: p.maxPerOrder,
                          })
                        }
                      >
                        Add
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
          {filtered.length === 0 && <p className="text-slate-400 text-sm">No products in this category yet.</p>}
        </ul>
      </div>

      {cart.count > 0 && (
        <div className="fixed bottom-0 inset-x-0 border-t border-slate-200 bg-white p-3 shadow-lg">
          <div className="mx-auto max-w-2xl">
            <Link href={`/store/${merchant.slug}/checkout`} className="btn-primary w-full flex justify-between px-5">
              <span>
                {cart.count} item{cart.count > 1 ? "s" : ""} · ${cart.total.toFixed(2)}
              </span>
              <span>Checkout →</span>
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}
