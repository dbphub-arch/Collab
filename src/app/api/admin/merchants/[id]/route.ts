import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { requireAdmin } from "@/lib/tenant";
import { ApiError, jsonError } from "@/lib/api";
import { MerchantStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

const schema = z.object({
  status: z.nativeEnum(MerchantStatus).optional(),
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional().nullable(),
  location: z.string().max(300).optional().nullable(),
});

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getAuthSession();
    requireAdmin(session);
    const merchant = await prisma.merchant.findUnique({
      where: { id: params.id },
      include: { settings: true, _count: { select: { orders: true, products: true } } },
    });
    if (!merchant) throw new ApiError(404, "Merchant not found");
    return NextResponse.json({ merchant });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getAuthSession();
    requireAdmin(session);
    const body = schema.parse(await req.json());
    const merchant = await prisma.merchant.update({ where: { id: params.id }, data: body });
    return NextResponse.json({ merchant });
  } catch (err) {
    return jsonError(err);
  }
}
