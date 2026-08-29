import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { requireAdmin } from "@/lib/tenant";
import { jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getAuthSession();
    requireAdmin(session);
    const orders = await prisma.order.findMany({
      where: { merchantId: params.id },
      include: { items: true, timeSlot: true },
      orderBy: { fulfilmentDate: "desc" },
      take: 500,
    });
    return NextResponse.json({ orders });
  } catch (err) {
    return jsonError(err);
  }
}
