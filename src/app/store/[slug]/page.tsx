import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { MerchantStatus } from "@prisma/client";
import { StorefrontClient } from "@/components/storefront/StorefrontClient";

export const dynamic = "force-dynamic";

export default async function StorePage({ params }: { params: { slug: string } }) {
  const merchant = await prisma.merchant.findUnique({
    where: { slug: params.slug },
    include: {
      settings: true,
      categories: { orderBy: { sortOrder: "asc" } },
      products: { where: { available: true }, orderBy: { name: "asc" } },
    },
  });

  if (!merchant || merchant.status !== MerchantStatus.ACTIVE) notFound();

  const serializable = {
    ...merchant,
    products: merchant.products.map((p) => ({ ...p, price: Number(p.price) })),
  };

  return <StorefrontClient merchant={serializable as any} />;
}
