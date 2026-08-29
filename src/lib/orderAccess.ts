import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api";
import { timingSafeTokenEquals } from "@/lib/orderToken";
import { getAuthSession } from "@/lib/session";
import { Role } from "@prisma/client";

/**
 * Central authorization for "can this caller see/act on this order": either they hold
 * the order's guest token, or they're the logged-in customer who placed it, or they're
 * staff/admin for the owning merchant. Used by both order lookup and cancellation.
 */
export async function getOrderWithAccess(orderId: string, token: string | null) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true, timeSlot: true, merchant: { select: { id: true, name: true, slug: true } } },
  });
  if (!order) throw new ApiError(404, "Order not found");

  if (token && timingSafeTokenEquals(token, order.guestToken)) return order;

  const session = await getAuthSession();
  if (session?.user) {
    if (session.user.role === Role.ADMIN) return order;
    if (session.user.customerId && session.user.customerId === order.customerId) return order;
    if (session.user.merchantIds.includes(order.merchantId)) return order;
  }

  throw new ApiError(403, "You don't have access to this order");
}
