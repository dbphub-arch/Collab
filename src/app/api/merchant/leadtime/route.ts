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
  fixedDates: z.array(z.string()).optional(),
});

export async function GET() {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    const rule = await prisma.leadTimeRule.findFirst({ where: { merchantId, productId: null } });
    return NextResponse.json({ rule, platformMinLeadHours: PLATFORM_MIN_LEAD_HOURS });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    const body = schema.parse(await req.json());

    if (body.mode === LeadTimeMode.ROLLING && body.minLeadHours && body.minLeadHours < PLATFORM_MIN_LEAD_HOURS) {
      throw new ApiError(400, `Lead time cannot be shorter than the platform minimum of ${PLATFORM_MIN_LEAD_HOURS} hours`);
    }

    const existing = await prisma.leadTimeRule.findFirst({ where: { merchantId, productId: null } });
    const data = {
      mode: body.mode,
      minLeadHours: clampLeadHours(body.minLeadHours ?? PLATFORM_MIN_LEAD_HOURS),
      fixedDates: (body.fixedDates ?? []).map((d) => new Date(`${d}T00:00:00.000Z`)),
    };

    const rule = existing
      ? await prisma.leadTimeRule.update({ where: { id: existing.id }, data })
      : await prisma.leadTimeRule.create({ data: { merchantId, ...data } });

    return NextResponse.json({ rule });
  } catch (err) {
    return jsonError(err);
  }
}
