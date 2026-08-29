import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { getCurrentMerchantId } from "@/lib/currentMerchant";
import { requireMerchantOwner } from "@/lib/tenant";
import { jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

const settingsSchema = z.object({
  pickupEnabled: z.boolean().optional(),
  deliveryEnabled: z.boolean().optional(),
  deliveryNotes: z.string().max(2000).optional().nullable(),
  operatingDays: z.array(z.number().int().min(0).max(6)).optional(),
  timezone: z.string().optional(),
});

const brandingSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional().nullable(),
  logoUrl: z.string().url().optional().or(z.literal("")).nullable(),
  coverUrl: z.string().url().optional().or(z.literal("")).nullable(),
  brandColor: z.string().max(20).optional(),
  whatsapp: z.string().max(30).optional().nullable(),
  contactPhone: z.string().max(30).optional().nullable(),
  contactEmail: z.string().email().optional().or(z.literal("")).nullable(),
  location: z.string().max(300).optional().nullable(),
});

export async function GET() {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    const [settings, merchant] = await Promise.all([
      prisma.merchantSettings.findUnique({ where: { merchantId } }),
      prisma.merchant.findUnique({ where: { id: merchantId } }),
    ]);
    return NextResponse.json({ settings, merchant });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getAuthSession();
    const merchantId = requireMerchantOwner(session, getCurrentMerchantId(session));
    const raw = await req.json();

    const settingsUpdate = settingsSchema.partial().parse(raw.settings ?? {});
    const brandingUpdate = brandingSchema.partial().parse(raw.branding ?? {});

    const [settings, merchant] = await prisma.$transaction([
      prisma.merchantSettings.upsert({
        where: { merchantId },
        update: settingsUpdate,
        create: { merchantId, ...settingsUpdate },
      }),
      prisma.merchant.update({
        where: { id: merchantId },
        data: {
          ...brandingUpdate,
          logoUrl: brandingUpdate.logoUrl === "" ? null : brandingUpdate.logoUrl,
          coverUrl: brandingUpdate.coverUrl === "" ? null : brandingUpdate.coverUrl,
          contactEmail: brandingUpdate.contactEmail === "" ? null : brandingUpdate.contactEmail,
        },
      }),
    ]);

    return NextResponse.json({ settings, merchant });
  } catch (err) {
    return jsonError(err);
  }
}
