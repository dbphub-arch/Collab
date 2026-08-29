import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { getCurrentMerchantId } from "@/lib/currentMerchant";
import { ApiError, jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

const schema = z.object({
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  maxOrders: z.number().int().positive(),
});

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    const date = await prisma.fulfilmentDate.findUnique({ where: { id: params.id } });
    if (!date || date.merchantId !== merchantId) throw new ApiError(404, "Date not found");

    const body = schema.parse(await req.json());
    const slot = await prisma.timeSlot.create({
      data: { fulfilmentDateId: params.id, startTime: body.startTime, endTime: body.endTime, maxOrders: body.maxOrders },
    });
    return NextResponse.json({ slot }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
