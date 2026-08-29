import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

/**
 * Page-level route guard for the merchant and admin portals. API routes do their own
 * session + tenant checks (see src/lib/tenant.ts) — this middleware only prevents an
 * unauthenticated/unauthorized browser from loading portal UI shells.
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isMerchantPortal = pathname.startsWith("/merchant");
  const isAdminPortal = pathname.startsWith("/admin");
  if (!isMerchantPortal && !isAdminPortal) return NextResponse.next();

  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });

  if (!token) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAdminPortal && token.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/", req.url));
  }

  if (isMerchantPortal && token.role !== "ADMIN" && token.role !== "MERCHANT_OWNER" && token.role !== "MERCHANT_STAFF") {
    return NextResponse.redirect(new URL("/", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/merchant/:path*", "/admin/:path*"],
};
