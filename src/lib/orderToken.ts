import crypto from "crypto";

/** A URL-safe random token given to every order (guest and account-linked alike) so an
 *  order can always be looked up/cancelled by "order id + token" without requiring login. */
export function generateGuestToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function timingSafeTokenEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
