import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { getCurrentMerchantId } from "@/lib/currentMerchant";
import { ApiError, jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

const schema = z.object({ isClosed: z.boolean().optional() });

async function assertOwnedDate(merchantId: string, dateId: string) {
  const date = await prisma.fulfilmentDate.findUnique({ where: { id: dateId } });
  if (!date || date.merchantId !== merchantId) throw new ApiError(404, "Date not found");
  return date;
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    await assertOwnedDate(merchantId, params.id);
    const body = schema.parse(await req.json());
    const date = await prisma.fulfilmentDate.update({ where: { id: params.id }, data: body });
    return NextResponse.json({ date });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    await assertOwnedDate(merchantId, params.id);
    await prisma.fulfilmentDate.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
