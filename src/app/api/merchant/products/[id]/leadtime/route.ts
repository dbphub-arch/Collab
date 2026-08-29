import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { getCurrentMerchantId } from "@/lib/currentMerchant";
import { ApiError, jsonError } from "@/lib/api";
import { clampLeadHours, PLATFORM_MIN_LEAD_HOURS } from "@/lib/leadtime";
import { LeadTimeMode } from "@prisma/client";

export const dynamic = "force-dynamic";

const schema = z.object({
  mode: z.nativeEnum(LeadTimeMode),
  minLeadHours: z.number().int().positive().optional(),
  fixedDates: z.array(z.string()).optional(), // "YYYY-MM-DD"
});

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    const product = await prisma.product.findUnique({ where: { id: params.id } });
    if (!product || product.merchantId !== merchantId) throw new ApiError(404, "Product not found");

    const body = schema.parse(await req.json());
    if (body.mode === LeadTimeMode.ROLLING && body.minLeadHours && body.minLeadHours < PLATFORM_MIN_LEAD_HOURS) {
      throw new ApiError(400, `Lead time cannot be shorter than the platform minimum of ${PLATFORM_MIN_LEAD_HOURS} hours`);
    }

    const rule = await prisma.leadTimeRule.upsert({
      where: { productId: params.id },
      update: {
        mode: body.mode,
        minLeadHours: clampLeadHours(body.minLeadHours ?? PLATFORM_MIN_LEAD_HOURS),
        fixedDates: (body.fixedDates ?? []).map((d) => new Date(`${d}T00:00:00.000Z`)),
      },
      create: {
        merchantId,
        productId: params.id,
        mode: body.mode,
        minLeadHours: clampLeadHours(body.minLeadHours ?? PLATFORM_MIN_LEAD_HOURS),
        fixedDates: (body.fixedDates ?? []).map((d) => new Date(`${d}T00:00:00.000Z`)),
      },
    });
    return NextResponse.json({ rule });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    const product = await prisma.product.findUnique({ where: { id: params.id } });
    if (!product || product.merchantId !== merchantId) throw new ApiError(404, "Product not found");

    await prisma.leadTimeRule.deleteMany({ where: { productId: params.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
