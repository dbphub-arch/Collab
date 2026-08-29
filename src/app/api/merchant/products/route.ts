import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { getCurrentMerchantId } from "@/lib/currentMerchant";
import { jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  imageUrl: z.string().url().optional().or(z.literal("")),
  price: z.number().nonnegative(),
  categoryId: z.string().optional().nullable(),
  available: z.boolean().optional(),
  maxPerOrder: z.number().int().positive().optional().nullable(),
  stockLimit: z.number().int().positive().optional().nullable(),
});

export async function GET() {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    const products = await prisma.product.findMany({
      where: { merchantId },
      include: { category: true, leadTimeRule: true, variants: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ products });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    const body = createSchema.parse(await req.json());

    const product = await prisma.product.create({
      data: {
        merchantId,
        name: body.name,
        description: body.description,
        imageUrl: body.imageUrl || undefined,
        price: body.price,
        categoryId: body.categoryId || undefined,
        available: body.available ?? true,
        maxPerOrder: body.maxPerOrder ?? undefined,
        stockLimit: body.stockLimit ?? undefined,
      },
    });
    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
