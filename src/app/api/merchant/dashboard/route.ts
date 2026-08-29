import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { getCurrentMerchantId } from "@/lib/currentMerchant";
import { jsonError } from "@/lib/api";
import { FulfilmentStatus, PaymentStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

function startOfDay(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export async function GET() {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);

    const today = startOfDay(new Date());
    const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
    const dayAfterTomorrow = new Date(today.getTime() + 2 * 24 * 60 * 60 * 1000);

    const [
      todayCount,
      tomorrowCount,
      upcomingCount,
      totalOrders,
      unpaidCount,
      paidCount,
      cancelledCount,
    ] = await Promise.all([
      prisma.order.count({ where: { merchantId, fulfilmentDate: today } }),
      prisma.order.count({ where: { merchantId, fulfilmentDate: tomorrow } }),
      prisma.order.count({
        where: { merchantId, fulfilmentDate: { gte: dayAfterTomorrow }, fulfilmentStatus: FulfilmentStatus.CONFIRMED },
      }),
      prisma.order.count({ where: { merchantId } }),
      prisma.order.count({ where: { merchantId, paymentStatus: PaymentStatus.UNPAID, fulfilmentStatus: { not: FulfilmentStatus.CANCELLED } } }),
      prisma.order.count({ where: { merchantId, paymentStatus: { in: [PaymentStatus.PAID_CASH, PaymentStatus.PAID_CARD] } } }),
      prisma.order.count({ where: { merchantId, fulfilmentStatus: FulfilmentStatus.CANCELLED } }),
    ]);

    const bySlot = await prisma.order.groupBy({
      by: ["timeSlotId"],
      where: { merchantId, fulfilmentDate: { gte: today } },
      _count: true,
    });

    return NextResponse.json({
      todayCount,
      tomorrowCount,
      upcomingCount,
      totalOrders,
      unpaidCount,
      paidCount,
      cancelledCount,
      bySlot,
    });
  } catch (err) {
    return jsonError(err);
  }
}
