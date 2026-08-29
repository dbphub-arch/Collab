import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { getCurrentMerchantId } from "@/lib/currentMerchant";
import { ApiError, jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional().nullable(),
  imageUrl: z.string().url().optional().or(z.literal("")).nullable(),
  price: z.number().nonnegative().optional(),
  categoryId: z.string().optional().nullable(),
  available: z.boolean().optional(),
  maxPerOrder: z.number().int().positive().optional().nullable(),
  stockLimit: z.number().int().positive().optional().nullable(),
});

async function assertOwnedProduct(merchantId: string, productId: string) {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product || product.merchantId !== merchantId) throw new ApiError(404, "Product not found");
  return product;
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    await assertOwnedProduct(merchantId, params.id);

    const body = updateSchema.parse(await req.json());
    const product = await prisma.product.update({
      where: { id: params.id },
      data: {
        ...body,
        imageUrl: body.imageUrl === "" ? null : body.imageUrl ?? undefined,
      },
    });
    return NextResponse.json({ product });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getAuthSession();
    const merchantId = getCurrentMerchantId(session);
    await assertOwnedProduct(merchantId, params.id);
    await prisma.product.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
