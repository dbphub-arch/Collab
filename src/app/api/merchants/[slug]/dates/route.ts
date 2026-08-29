import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, jsonError } from "@/lib/api";
import { listAvailableDates } from "@/lib/availability";
import { MerchantStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: { slug: string } }) {
  try {
    const merchant = await prisma.merchant.findUnique({ where: { slug: params.slug } });
    if (!merchant || merchant.status !== MerchantStatus.ACTIVE) throw new ApiError(404, "Store not found");

    const productId = req.nextUrl.searchParams.get("productId") ?? undefined;
    const dates = await listAvailableDates(merchant.id, productId);
    return NextResponse.json({ dates });
  } catch (err) {
    return jsonError(err);
  }
}
