import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { getCurrentMerchantId } from "@/lib/currentMerchant";
import { jsonError } from "@/lib/api";
import { FulfilmentStatus, FulfilmentType, PaymentStatus, Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);

    const sp = req.nextUrl.searchParams;
    const where: Prisma.OrderWhereInput = { merchantId };

    const date = sp.get("date");
    if (date) where.fulfilmentDate = new Date(`${date}T00:00:00.000Z`);
    const fulfilmentStatus = sp.get("fulfilmentStatus");
    if (fulfilmentStatus) where.fulfilmentStatus = fulfilmentStatus as FulfilmentStatus;
    const paymentStatus = sp.get("paymentStatus");
    if (paymentStatus) where.paymentStatus = paymentStatus as PaymentStatus;
    const fulfilmentType = sp.get("fulfilmentType");
    if (fulfilmentType) where.fulfilmentType = fulfilmentType as FulfilmentType;

    const orders = await prisma.order.findMany({
      where,
      include: { items: true, timeSlot: true },
      orderBy: { fulfilmentDate: "asc" },
      take: 500,
    });

    return NextResponse.json({ orders });
  } catch (err) {
    return jsonError(err);
  }
}
