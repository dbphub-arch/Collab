import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError, jsonError } from "@/lib/api";
import { getOrderWithAccess } from "@/lib/orderAccess";
import { rateLimit, clientIpFrom } from "@/lib/rateLimit";
import { notifyOrderCancelled } from "@/lib/notifications";
import { FulfilmentStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

const schema = z.object({ token: z.string().optional() });

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const ip = clientIpFrom(req.headers);
    const { allowed } = rateLimit(`order-cancel:${ip}`, { limit: 20, windowMs: 10 * 60 * 1000 });
    if (!allowed) return NextResponse.json({ error: "Too many requests, try again shortly." }, { status: 429 });

    const { token } = schema.parse(await req.json().catch(() => ({})));

    // Access check: guest token OR the order's own logged-in customer OR merchant/admin.
    // Self-service cancellation, per product spec, is customer-initiated only — merchants
    // never approve or block it — but merchant/admin staff are still allowed to view.
    const order = await getOrderWithAccess(params.id, token ?? req.nextUrl.searchParams.get("token"));

    const session = await import("@/lib/session").then((m) => m.getAuthSession());
    const isMerchantStaff =
      session?.user &&
      (session.user.role === "ADMIN" || session.user.merchantIds.includes(order.merchantId));
    const isSelfService =
      (token && token === order.guestToken) ||
      (session?.user?.customerId && session.user.customerId === order.customerId);

    if (!isSelfService && !isMerchantStaff) {
      throw new ApiError(403, "You don't have access to this order");
    }
    // Merchants don't have a cancellation approval step in this product — cancellation is
    // customer self-service only. Staff/admin cannot cancel on a customer's behalf via this
    // endpoint; they can only reach here to confirm access, so block non-self-service calls.
    if (!isSelfService) {
      throw new ApiError(403, "Only the customer can cancel their own order");
    }

    if (order.fulfilmentStatus !== FulfilmentStatus.CONFIRMED) {
      throw new ApiError(
        409,
        order.fulfilmentStatus === FulfilmentStatus.CANCELLED
          ? "This order is already cancelled"
          : "This order has already been fulfilled and can no longer be cancelled — contact the merchant directly"
      );
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: { fulfilmentStatus: FulfilmentStatus.CANCELLED, cancelledAt: new Date() },
    });

    await notifyOrderCancelled(updated, order.merchant.name).catch((e) => console.error("notify cancel failed", e));

    return NextResponse.json({ order: updated });
  } catch (err) {
    return jsonError(err);
  }
}
