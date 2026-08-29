import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthSession } from "@/lib/session";
import { requireAdmin } from "@/lib/tenant";
import { jsonError } from "@/lib/api";
import { FulfilmentStatus, FulfilmentType, PaymentStatus, Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

function buildWhere(sp: URLSearchParams): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {};
  const merchantId = sp.get("merchantId");
  if (merchantId) where.merchantId = merchantId;
  const date = sp.get("date");
  if (date) where.fulfilmentDate = new Date(`${date}T00:00:00.000Z`);
  const fulfilmentStatus = sp.get("fulfilmentStatus");
  if (fulfilmentStatus) where.fulfilmentStatus = fulfilmentStatus as FulfilmentStatus;
  const paymentStatus = sp.get("paymentStatus");
  if (paymentStatus) where.paymentStatus = paymentStatus as PaymentStatus;
  const fulfilmentType = sp.get("fulfilmentType");
  if (fulfilmentType) where.fulfilmentType = fulfilmentType as FulfilmentType;
  const q = sp.get("q");
  if (q) {
    where.OR = [
      { id: { contains: q, mode: "insensitive" } },
      { customerName: { contains: q, mode: "insensitive" } },
      { customerPhone: { contains: q, mode: "insensitive" } },
      { customerEmail: { contains: q, mode: "insensitive" } },
    ];
  }
  return where;
}

export async function GET(req: NextRequest) {
  try {
    const session = await getAuthSession();
    requireAdmin(session);

    const sp = req.nextUrl.searchParams;
    const where = buildWhere(sp);
    const format = sp.get("format");

    const orders = await prisma.order.findMany({
      where,
      include: { items: true, timeSlot: true, merchant: { select: { name: true, slug: true } } },
      orderBy: { fulfilmentDate: "desc" },
      take: 1000,
    });

    if (format === "csv") {
      const header = [
        "Order ID",
        "Merchant",
        "Customer",
        "Phone",
        "Email",
        "Fulfilment Type",
        "Fulfilment Date",
        "Slot",
        "Payment Status",
        "Fulfilment Status",
        "Reference Total",
      ];
      const rows = orders.map((o) =>
        [
          o.id,
          o.merchant.name,
          o.customerName,
          o.customerPhone,
          o.customerEmail ?? "",
          o.fulfilmentType,
          o.fulfilmentDate.toISOString().slice(0, 10),
          `${o.timeSlot.startTime}-${o.timeSlot.endTime}`,
          o.paymentStatus,
          o.fulfilmentStatus,
          o.referenceTotal.toString(),
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      );
      const csv = [header.join(","), ...rows].join("\n");
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": `attachment; filename="preordrz-orders.csv"`,
        },
      });
    }

    return NextResponse.json({ orders });
  } catch (err) {
    return jsonError(err);
  }
}
