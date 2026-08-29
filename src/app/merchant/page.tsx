"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMerchantContext } from "@/lib/useMerchantContext";

export default function MerchantIndexPage() {
  const router = useRouter();
  const { needsOnboarding, loading } = useMerchantContext();

  useEffect(() => {
    if (loading) return;
    router.replace(needsOnboarding ? "/merchant/onboarding" : "/merchant/dashboard");
  }, [loading, needsOnboarding, router]);

  return null;
}
