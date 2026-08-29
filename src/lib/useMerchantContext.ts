"use client";

import { useEffect, useState } from "react";

export type MerchantContext = {
  merchant: {
    id: string;
    slug: string;
    name: string;
    status: "PENDING" | "ACTIVE" | "SUSPENDED";
    description: string | null;
    logoUrl: string | null;
    coverUrl: string | null;
    brandColor: string | null;
    whatsapp: string | null;
    contactPhone: string | null;
    contactEmail: string | null;
    location: string | null;
    settings: {
      pickupEnabled: boolean;
      deliveryEnabled: boolean;
      deliveryNotes: string | null;
      operatingDays: number[];
      timezone: string;
    } | null;
  } | null;
  role: string;
};

export function useMerchantContext() {
  const [data, setData] = useState<MerchantContext | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/merchant/context")
      .then(async (r) => {
        if (r.status === 403) {
          setNeedsOnboarding(true);
          return null;
        }
        const d = await r.json();
        return d;
      })
      .then((d) => d && setData(d))
      .finally(() => setLoading(false));
  }, []);

  return { data, needsOnboarding, loading };
}
