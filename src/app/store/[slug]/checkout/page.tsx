import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { MerchantStatus } from "@prisma/client";
import { CheckoutClient } from "@/components/storefront/CheckoutClient";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({ params }: { params: { slug: string } }) {
  const merchant = await prisma.merchant.findUnique({
    where: { slug: params.slug },
    include: { settings: true },
  });
  if (!merchant || merchant.status !== MerchantStatus.ACTIVE) notFound();

  return (
    <CheckoutClient
      merchant={{
        slug: merchant.slug,
        name: merchant.name,
        pickupEnabled: merchant.settings?.pickupEnabled ?? true,
        deliveryEnabled: merchant.settings?.deliveryEnabled ?? false,
        deliveryNotes: merchant.settings?.deliveryNotes ?? null,
      }}
    />
  );
}
