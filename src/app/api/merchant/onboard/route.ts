import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { requireAuth } from "@/lib/tenant";
import { ApiError, jsonError } from "@/lib/api";
import { MerchantStatus, MerchantUserRole, Role, LeadTimeMode } from "@prisma/client";
import { PLATFORM_MIN_LEAD_HOURS } from "@/lib/leadtime";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().min(1).max(200),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and hyphens only"),
  description: z.string().max(2000).optional(),
  location: z.string().max(300).optional(),
  contactPhone: z.string().max(30).optional(),
});

// Any signed-in user can register a new store. New stores start PENDING and become
// visible to customers only once an admin activates them (see /api/admin/merchants/[id]).
export async function POST(req: NextRequest) {
  try {
    const session = await getAuthSession();
    const user = requireAuth(session);
    const body = schema.parse(await req.json());

    const existing = await prisma.merchant.findUnique({ where: { slug: body.slug } });
    if (existing) throw new ApiError(409, "That store URL is already taken");

    const merchant = await prisma.$transaction(async (tx) => {
      const m = await tx.merchant.create({
        data: {
          name: body.name,
          slug: body.slug,
          description: body.description,
          location: body.location,
          contactPhone: body.contactPhone,
          status: MerchantStatus.PENDING,
          settings: { create: { pickupEnabled: true, deliveryEnabled: false } },
        },
      });
      await tx.leadTimeRule.create({
        data: { merchantId: m.id, mode: LeadTimeMode.ROLLING, minLeadHours: PLATFORM_MIN_LEAD_HOURS },
      });
      await tx.merchantUser.create({ data: { merchantId: m.id, userId: user.id, role: MerchantUserRole.OWNER } });
      await tx.user.update({ where: { id: user.id }, data: { role: Role.MERCHANT_OWNER } });
      return m;
    });

    return NextResponse.json({ merchant }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
