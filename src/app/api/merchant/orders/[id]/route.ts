import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { getCurrentMerchantId } from "@/lib/currentMerchant";
import { ApiError, jsonError } from "@/lib/api";
import { FulfilmentStatus, PaymentStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

// Merchants manage payment collection and pickup/delivery confirmation only.
// Cancellation is customer self-service (see /api/orders/[id]/cancel) — merchants never
// cancel or approve cancellations from this endpoint.
const schema = z.object({
  paymentStatus: z.nativeEnum(PaymentStatus).optional(),
  fulfilmentStatus: z
    .enum([FulfilmentStatus.PICKED_UP, FulfilmentStatus.DELIVERED, FulfilmentStatus.NO_SHOW])
    .optional(),
});

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    const order = await prisma.order.findUnique({ where: { id: params.id }, include: { items: true, timeSlot: true } });
    if (!order || order.merchantId !== merchantId) throw new ApiError(404, "Order not found");
    return NextResponse.json({ order });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    const order = await prisma.order.findUnique({ where: { id: params.id } });
    if (!order || order.merchantId !== merchantId) throw new ApiError(404, "Order not found");
    if (order.fulfilmentStatus === FulfilmentStatus.CANCELLED) {
      throw new ApiError(409, "This order was cancelled by the customer and can't be updated");
    }

    const body = schema.parse(await req.json());
    const updated = await prisma.order.update({ where: { id: params.id }, data: body });
    return NextResponse.json({ order: updated });
  } catch (err) {
    return jsonError(err);
  }
}
