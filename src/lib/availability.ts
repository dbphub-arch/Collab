import { prisma } from "@/lib/prisma";
import { getEffectiveLeadTimeRule, isSlotOrderable } from "@/lib/leadtime";
import { slotDateTime, getSlotLoad } from "@/lib/slots";

const LOOKAHEAD_DAYS = 90;

export async function listAvailableDates(merchantId: string, productId?: string | null) {
  const [settings, rule] = await Promise.all([
    prisma.merchantSettings.findUnique({ where: { merchantId } }),
    getEffectiveLeadTimeRule(merchantId, productId),
  ]);
  const timezone = settings?.timezone ?? "UTC";
  const operatingDays = settings?.operatingDays ?? [0, 1, 2, 3, 4, 5, 6];

  const now = new Date();
  const horizon = new Date(now.getTime() + LOOKAHEAD_DAYS * 24 * 60 * 60 * 1000);

  const dates = await prisma.fulfilmentDate.findMany({
    where: {
      merchantId,
      isClosed: false,
      date: { gte: new Date(now.toDateString()), lte: horizon },
    },
    include: { slots: true },
    orderBy: { date: "asc" },
  });

  const results: { date: string; slotsAvailable: number }[] = [];

  for (const fd of dates) {
    if (!operatingDays.includes(fd.date.getUTCDay())) continue;

    let availableCount = 0;
    for (const slot of fd.slots) {
      const dt = slotDateTime(fd.date, slot.startTime, timezone);
      if (!isSlotOrderable(rule, dt, now)) continue;
      const load = await getSlotLoad(slot.id);
      if (!load.soldOut) availableCount++;
    }
    if (availableCount > 0) {
      results.push({ date: fd.date.toISOString().slice(0, 10), slotsAvailable: availableCount });
    }
  }

  return results;
}

export async function listSlotsForDate(merchantId: string, dateStr: string, productId?: string | null) {
  const [settings, rule] = await Promise.all([
    prisma.merchantSettings.findUnique({ where: { merchantId } }),
    getEffectiveLeadTimeRule(merchantId, productId),
  ]);
  const timezone = settings?.timezone ?? "UTC";

  const date = new Date(`${dateStr}T00:00:00.000Z`);
  const fd = await prisma.fulfilmentDate.findUnique({
    where: { merchantId_date: { merchantId, date } },
    include: { slots: { orderBy: { startTime: "asc" } } },
  });
  if (!fd || fd.isClosed) return [];

  const now = new Date();
  const out = [];
  for (const slot of fd.slots) {
    const dt = slotDateTime(fd.date, slot.startTime, timezone);
    const orderable = isSlotOrderable(rule, dt, now);
    const load = await getSlotLoad(slot.id);
    out.push({
      id: slot.id,
      startTime: slot.startTime,
      endTime: slot.endTime,
      maxOrders: slot.maxOrders,
      remaining: Math.max(0, load.maxOrders - load.taken),
      soldOut: load.soldOut,
      orderable: orderable && !load.soldOut,
    });
  }
  return out;
}
