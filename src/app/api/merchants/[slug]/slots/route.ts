import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, jsonError } from "@/lib/api";
import { listSlotsForDate } from "@/lib/availability";
import { MerchantStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: { slug: string } }) {
  try {
    const merchant = await prisma.merchant.findUnique({ where: { slug: params.slug } });
    if (!merchant || merchant.status !== MerchantStatus.ACTIVE) throw new ApiError(404, "Store not found");

    const date = req.nextUrl.searchParams.get("date");
    if (!date) throw new ApiError(400, "date is required (YYYY-MM-DD)");
    const productId = req.nextUrl.searchParams.get("productId") ?? undefined;

    const slots = await listSlotsForDate(merchant.id, date, productId);
    return NextResponse.json({ slots });
  } catch (err) {
    return jsonError(err);
  }
}
