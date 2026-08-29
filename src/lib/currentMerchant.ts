import type { Session } from "next-auth";
import { ApiError } from "@/lib/api";
import { requireMerchantContext } from "@/lib/tenant";

/**
 * Resolves "the merchant this portal session is scoped to" straight from the session —
 * a client can never pass a merchantId into a merchant-portal route and have it honored.
 * MERCHANT_STAFF/OWNER users are expected to belong to exactly one merchant.
 */
export function getCurrentMerchantId(session: Session | null): string {
  if (!session?.user) throw new ApiError(401, "Authentication required");
  const merchantId = session.user.merchantIds[0];
  if (!merchantId) throw new ApiError(403, "No merchant account linked to this user");
  return requireMerchantContext(session, merchantId);
}
