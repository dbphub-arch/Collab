import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError, jsonError } from "@/lib/api";
import { rateLimit, clientIpFrom } from "@/lib/rateLimit";
import { generateGuestToken } from "@/lib/orderToken";
import { getEffectiveLeadTimeRule, isSlotOrderable } from "@/lib/leadtime";
import { slotDateTime, assertSlotCapacityTx } from "@/lib/slots";
import { getAuthSession } from "@/lib/session";
import { notifyOrderPlaced } from "@/lib/notifications";
import { MerchantStatus, FulfilmentType, FulfilmentStatus, PaymentStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

const orderSchema = z.object({
  merchantSlug: z.string(),
  items: z
    .array(
      z.object({
        productId: z.string(),
        quantity: z.number().int().positive().max(999),
        variantSelection: z.record(z.string()).optional(),
      })
    )
    .min(1),
  fulfilmentType: z.nativeEnum(FulfilmentType),
  deliveryAddress: z.string().optional(),
  date: z.string(), // YYYY-MM-DD
  timeSlotId: z.string(),
  customerName: z.string().min(1).max(200),
  customerPhone: z.string().min(3).max(50),
  customerEmail: z.string().email().optional().or(z.literal("")),
  notes: z.string().max(2000).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = clientIpFrom(req.headers);
    const { allowed } = rateLimit(`order-create:${ip}`, { limit: 10, windowMs: 10 * 60 * 1000 });
    if (!allowed) return NextResponse.json({ error: "Too many orders placed, slow down and try again shortly." }, { status: 429 });

    const body = orderSchema.parse(await req.json());

    const merchant = await prisma.merchant.findUnique({
      where: { slug: body.merchantSlug },
      include: { settings: true },
    });
    if (!merchant || merchant.status !== MerchantStatus.ACTIVE) throw new ApiError(404, "Store not found");

    if (body.fulfilmentType === FulfilmentType.PICKUP && !merchant.settings?.pickupEnabled) {
      throw new ApiError(400, "This store does not offer pickup");
    }
    if (body.fulfilmentType === FulfilmentType.DELIVERY) {
      if (!merchant.settings?.deliveryEnabled) throw new ApiError(400, "This store does not offer delivery");
      if (!body.deliveryAddress || body.deliveryAddress.trim().length < 5) {
        throw new ApiError(400, "A delivery address is required for delivery orders");
      }
    }

    const timeSlot = await prisma.timeSlot.findUnique({
      where: { id: body.timeSlotId },
      include: { fulfilmentDate: true },
    });
    if (!timeSlot || timeSlot.fulfilmentDate.merchantId !== merchant.id || timeSlot.fulfilmentDate.isClosed) {
      throw new ApiError(400, "That time slot is no longer available");
    }
    const dateStr = timeSlot.fulfilmentDate.date.toISOString().slice(0, 10);
    if (dateStr !== body.date) throw new ApiError(400, "Slot does not match the selected date");

    const productIds = body.items.map((i) => i.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, merchantId: merchant.id, available: true },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));
    if (productMap.size !== new Set(productIds).size) {
      throw new ApiError(400, "One or more items are no longer available");
    }

    const timezone = merchant.settings?.timezone ?? "UTC";
    const now = new Date();

    // Server-side lead-time validation per item (each product may override the store rule).
    for (const item of body.items) {
      const rule = await getEffectiveLeadTimeRule(merchant.id, item.productId);
      const dt = slotDateTime(timeSlot.fulfilmentDate.date, timeSlot.startTime, timezone);
      if (!isSlotOrderable(rule, dt, now)) {
        throw new ApiError(400, `${productMap.get(item.productId)?.name ?? "An item"} can't be ordered for that date/time`);
      }
      const product = productMap.get(item.productId)!;
      if (product.maxPerOrder && item.quantity > product.maxPerOrder) {
        throw new ApiError(400, `${product.name}: maximum ${product.maxPerOrder} per order`);
      }
      if (product.stockLimit != null) {
        const existingQty = await prisma.orderItem.aggregate({
          _sum: { quantity: true },
          where: { productId: product.id, order: { fulfilmentStatus: { not: FulfilmentStatus.CANCELLED } } },
        });
        const already = existingQty._sum.quantity ?? 0;
        if (already + item.quantity > product.stockLimit) {
          throw new ApiError(400, `${product.name} is sold out`);
        }
      }
    }

    const session = await getAuthSession();
    let customerId: string | null = null;
    if (session?.user?.customerId) customerId = session.user.customerId;

    const items = body.items.map((i) => {
      const product = productMap.get(i.productId)!;
      const unitPrice = Number(product.price);
      return {
        productId: product.id,
        productName: product.name,
        variantSelection: i.variantSelection ?? undefined,
        quantity: i.quantity,
        unitPrice,
        lineTotal: unitPrice * i.quantity,
      };
    });
    const referenceTotal = items.reduce((sum, i) => sum + i.lineTotal, 0);

    const order = await prisma.$transaction(async (tx) => {
      await assertSlotCapacityTx(tx, timeSlot.id);
      return tx.order.create({
        data: {
          merchantId: merchant.id,
          customerId,
          guestToken: generateGuestToken(),
          customerName: body.customerName,
          customerPhone: body.customerPhone,
          customerEmail: body.customerEmail || undefined,
          fulfilmentType: body.fulfilmentType,
          deliveryAddress: body.fulfilmentType === FulfilmentType.DELIVERY ? body.deliveryAddress : null,
          fulfilmentDate: timeSlot.fulfilmentDate.date,
          timeSlotId: timeSlot.id,
          referenceTotal,
          paymentStatus: PaymentStatus.UNPAID,
          fulfilmentStatus: FulfilmentStatus.CONFIRMED,
          notes: body.notes,
          items: { create: items },
        },
      });
    });

    await notifyOrderPlaced(order, merchant.name).catch((e) => console.error("notify order placed failed", e));

    return NextResponse.json({ orderId: order.id, guestToken: order.guestToken }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "SLOT_SOLD_OUT") {
      return NextResponse.json({ error: "That slot just sold out — pick another." }, { status: 409 });
    }
    return jsonError(err);
  }
}
