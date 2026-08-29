import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { requireAuth } from "@/lib/tenant";
import { jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getAuthSession();
    const user = requireAuth(session);
    if (!user.customerId) return NextResponse.json({ orders: [] });

    const orders = await prisma.order.findMany({
      where: { customerId: user.customerId },
      include: { items: true, timeSlot: true, merchant: { select: { name: true, slug: true, logoUrl: true } } },
      orderBy: { fulfilmentDate: "desc" },
    });

    return NextResponse.json({ orders });
  } catch (err) {
    return jsonError(err);
  }
}
