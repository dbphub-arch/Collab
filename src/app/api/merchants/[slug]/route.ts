import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { MerchantStatus } from "@prisma/client";
import { ApiError, jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Public storefront payload: everything a customer needs to browse and add to cart. */
export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  try {
    const merchant = await prisma.merchant.findUnique({
      where: { slug: params.slug },
      include: {
        settings: true,
        categories: { orderBy: { sortOrder: "asc" } },
        products: {
          where: { available: true },
          include: { variants: true, leadTimeRule: true },
          orderBy: { name: "asc" },
        },
      },
    });

    if (!merchant || merchant.status !== MerchantStatus.ACTIVE) {
      throw new ApiError(404, "Store not found");
    }

    return NextResponse.json({
      merchant: {
        id: merchant.id,
        slug: merchant.slug,
        name: merchant.name,
        description: merchant.description,
        logoUrl: merchant.logoUrl,
        coverUrl: merchant.coverUrl,
        brandColor: merchant.brandColor,
        whatsapp: merchant.whatsapp,
        contactPhone: merchant.contactPhone,
        contactEmail: merchant.contactEmail,
        location: merchant.location,
        settings: merchant.settings,
        categories: merchant.categories,
        products: merchant.products,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
