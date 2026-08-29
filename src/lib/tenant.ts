import type { Session } from "next-auth";
import { Role } from "@prisma/client";
import { ApiError } from "@/lib/api";

/**
 * Tenant isolation gate. Every merchant-portal API route MUST call this with the
 * merchantId it is about to query/mutate, and MUST use the returned id (not a raw
 * client-supplied one) in every Prisma `where` clause that follows. This is the one
 * place that decides whether "session user X can touch merchant Y" — never re-derive
 * that decision ad hoc in a route handler.
 */
export function requireMerchantContext(session: Session | null, merchantId: string): string {
  if (!session?.user) throw new ApiError(401, "Authentication required");
  if (session.user.role === Role.ADMIN) return merchantId;
  if (session.user.role !== Role.MERCHANT_OWNER && session.user.role !== Role.MERCHANT_STAFF) {
    throw new ApiError(403, "Merchant access required");
  }
  if (!session.user.merchantIds.includes(merchantId)) {
    throw new ApiError(403, "You do not have access to this merchant");
  }
  return merchantId;
}

/** Owner-only actions (e.g. changing fulfilment settings, inviting staff). */
export function requireMerchantOwner(session: Session | null, merchantId: string): string {
  const id = requireMerchantContext(session, merchantId);
  if (session!.user.role === Role.ADMIN) return id;
  if (session!.user.role !== Role.MERCHANT_OWNER) {
    throw new ApiError(403, "Only the store owner can do this");
  }
  return id;
}

export function requireAdmin(session: Session | null) {
  if (!session?.user || session.user.role !== Role.ADMIN) {
    throw new ApiError(403, "Admin access required");
  }
}

export function requireAuth(session: Session | null) {
  if (!session?.user) throw new ApiError(401, "Authentication required");
  return session.user;
}
