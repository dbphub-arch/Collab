import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { getCurrentMerchantId } from "@/lib/currentMerchant";
import { jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

const schema = z.object({ name: z.string().min(1).max(100), sortOrder: z.number().int().optional() });

export async function GET() {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    const categories = await prisma.category.findMany({ where: { merchantId }, orderBy: { sortOrder: "asc" } });
    return NextResponse.json({ categories });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    const body = schema.parse(await req.json());
    const category = await prisma.category.create({
      data: { merchantId, name: body.name, sortOrder: body.sortOrder ?? 0 },
    });
    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
