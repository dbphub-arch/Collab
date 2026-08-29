import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { getCurrentMerchantId } from "@/lib/currentMerchant";
import { jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    const merchant = await prisma.merchant.findUnique({
      where: { id: merchantId },
      include: { settings: true },
    });
    return NextResponse.json({ merchant, role: session!.user.role });
  } catch (err) {
    return jsonError(err);
  }
}
