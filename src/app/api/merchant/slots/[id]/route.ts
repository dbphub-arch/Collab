import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { getCurrentMerchantId } from "@/lib/currentMerchant";
import { ApiError, jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    const slot = await prisma.timeSlot.findUnique({ where: { id: params.id }, include: { fulfilmentDate: true } });
    if (!slot || slot.fulfilmentDate.merchantId !== merchantId) throw new ApiError(404, "Slot not found");
    await prisma.timeSlot.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
