import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { notifyUpcomingReminder, notifyUnpaidReminder } from "@/lib/notifications";
import { FulfilmentStatus, PaymentStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

/**
 * Scheduled job (wire up with e.g. Vercel Cron hitting this URL hourly, sending
 * `Authorization: Bearer $CRON_SECRET`). Sends:
 *  - customer reminders for orders fulfilling in the next ~24h
 *  - merchant reminders for still-UNPAID orders fulfilling in the next ~24h
 */
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const now = new Date();
  const soon = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const upcoming = await prisma.order.findMany({
    where: {
      fulfilmentStatus: FulfilmentStatus.CONFIRMED,
      fulfilmentDate: { gte: now, lte: soon },
    },
    include: { merchant: { select: { name: true } } },
  });

  let remindersSent = 0;
  let unpaidRemindersSent = 0;

  for (const order of upcoming) {
    await notifyUpcomingReminder(order, order.merchant.name);
    remindersSent++;
    if (order.paymentStatus === PaymentStatus.UNPAID) {
      await notifyUnpaidReminder(order, order.merchant.name);
      unpaidRemindersSent++;
    }
  }

  return NextResponse.json({ remindersSent, unpaidRemindersSent });
}
