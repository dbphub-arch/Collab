import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { requireAdmin } from "@/lib/tenant";
import { jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getAuthSession();
    requireAdmin(session);

    const q = req.nextUrl.searchParams.get("q");
    const merchants = await prisma.merchant.findMany({
      where: q
        ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { slug: { contains: q, mode: "insensitive" } }] }
        : undefined,
      include: { _count: { select: { orders: true, products: true } } },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ merchants });
  } catch (err) {
    return jsonError(err);
  }
}
