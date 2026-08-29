import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { MerchantStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

/** Public merchant directory — secondary discovery channel. */
export async function GET() {
  const merchants = await prisma.merchant.findMany({
    where: { status: MerchantStatus.ACTIVE },
    select: {
      slug: true,
      name: true,
      description: true,
      logoUrl: true,
      coverUrl: true,
      brandColor: true,
      location: true,
    },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ merchants });
}
