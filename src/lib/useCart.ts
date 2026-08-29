"use client";

import { useCallback, useEffect, useState } from "react";

export type CartItem = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string | null;
  maxPerOrder?: number | null;
};

function storageKey(slug: string) {
  return `preordrz-cart:${slug}`;
}

function readCart(slug: string): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey(slug));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/** Cart persists per-merchant in localStorage — survives reloads and app restarts. */
export function useCart(slug: string) {
  const [items, setItems] = useState<CartItem[]>([]);

  useEffect(() => {
    setItems(readCart(slug));
  }, [slug]);

  const persist = useCallback(
    (next: CartItem[]) => {
      setItems(next);
      window.localStorage.setItem(storageKey(slug), JSON.stringify(next));
    },
    [slug]
  );

  const addItem = useCallback(
    (item: Omit<CartItem, "quantity">, quantity = 1) => {
      const current = readCart(slug);
      const existing = current.find((i) => i.productId === item.productId);
      let next: CartItem[];
      if (existing) {
        const cap = item.maxPerOrder ?? Infinity;
        next = current.map((i) =>
          i.productId === item.productId ? { ...i, quantity: Math.min(cap, i.quantity + quantity) } : i
        );
      } else {
        next = [...current, { ...item, quantity }];
      }
      persist(next);
    },
    [slug, persist]
  );

  const updateQuantity = useCallback(
    (productId: string, quantity: number) => {
      const current = readCart(slug);
      const next =
        quantity <= 0
          ? current.filter((i) => i.productId !== productId)
          : current.map((i) => (i.productId === productId ? { ...i, quantity } : i));
      persist(next);
    },
    [slug, persist]
  );

  const removeItem = useCallback((productId: string) => updateQuantity(productId, 0), [updateQuantity]);

  const clear = useCallback(() => persist([]), [persist]);

  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const count = items.reduce((sum, i) => sum + i.quantity, 0);

  return { items, addItem, updateQuantity, removeItem, clear, total, count };
}
