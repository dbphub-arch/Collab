import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { requireAdmin } from "@/lib/tenant";
import { jsonError } from "@/lib/api";
import { MerchantStatus, FulfilmentStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

function startOfDay(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export async function GET() {
  try {
    const session = await getAuthSession();
    requireAdmin(session);

    const today = startOfDay(new Date());
    const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

    const [
      totalMerchants,
      activeMerchants,
      totalCustomers,
      ordersToday,
      upcomingOrders,
      totalOrders,
      cancelledOrders,
    ] = await Promise.all([
      prisma.merchant.count(),
      prisma.merchant.count({ where: { status: MerchantStatus.ACTIVE } }),
      prisma.customer.count(),
      prisma.order.count({ where: { fulfilmentDate: today } }),
      prisma.order.count({ where: { fulfilmentDate: { gte: tomorrow }, fulfilmentStatus: FulfilmentStatus.CONFIRMED } }),
      prisma.order.count(),
      prisma.order.count({ where: { fulfilmentStatus: FulfilmentStatus.CANCELLED } }),
    ]);

    const cancellationRate = totalOrders > 0 ? cancelledOrders / totalOrders : 0;

    return NextResponse.json({
      totalMerchants,
      activeMerchants,
      totalCustomers,
      ordersToday,
      upcomingOrders,
      totalOrders,
      cancellationRate,
    });
  } catch (err) {
    return jsonError(err);
  }
}
