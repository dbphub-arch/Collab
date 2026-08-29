import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { getCurrentMerchantId } from "@/lib/currentMerchant";
import { jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

const schema = z.object({
  date: z.string(), // YYYY-MM-DD
  slots: z
    .array(z.object({ startTime: z.string(), endTime: z.string(), maxOrders: z.number().int().positive() }))
    .optional(),
});

export async function GET() {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    const dates = await prisma.fulfilmentDate.findMany({
      where: { merchantId },
      include: { slots: true },
      orderBy: { date: "asc" },
    });
    return NextResponse.json({ dates });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    const body = schema.parse(await req.json());
    const date = new Date(`${body.date}T00:00:00.000Z`);

    const fulfilmentDate = await prisma.fulfilmentDate.upsert({
      where: { merchantId_date: { merchantId, date } },
      update: {},
      create: {
        merchantId,
        date,
        slots: body.slots ? { create: body.slots } : undefined,
      },
      include: { slots: true },
    });
    return NextResponse.json({ date: fulfilmentDate }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
