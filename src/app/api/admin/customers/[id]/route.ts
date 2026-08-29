import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { requireAdmin } from "@/lib/tenant";
import { ApiError, jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getAuthSession();
    requireAdmin(session);
    const customer = await prisma.customer.findUnique({
      where: { id: params.id },
      include: {
        orders: {
          include: { items: true, timeSlot: true, merchant: { select: { name: true, slug: true } } },
          orderBy: { fulfilmentDate: "desc" },
        },
      },
    });
    if (!customer) throw new ApiError(404, "Customer not found");
    return NextResponse.json({ customer });
  } catch (err) {
    return jsonError(err);
  }
}
