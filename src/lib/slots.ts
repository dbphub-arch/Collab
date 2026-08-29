import { zonedTimeToUtc } from "date-fns-tz";
import { prisma } from "@/lib/prisma";
import { FulfilmentStatus } from "@prisma/client";

/** Combine a UTC-midnight calendar date with an "HH:mm" local time into an absolute instant. */
export function slotDateTime(fulfilmentDate: Date, startTime: string, timezone: string): Date {
  const y = fulfilmentDate.getUTCFullYear();
  const m = fulfilmentDate.getUTCMonth();
  const d = fulfilmentDate.getUTCDate();
  const [hh, mm] = startTime.split(":").map(Number);
  const naive = new Date(Date.UTC(y, m, d, hh, mm, 0));
  // naive currently holds the wall-clock numbers tagged as UTC; reinterpret as `timezone` wall clock.
  const isoLocal = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}T${startTime}:00`;
  try {
    return zonedTimeToUtc(isoLocal, timezone);
  } catch {
    return naive;
  }
}

/** Orders that occupy capacity — cancelled orders free up their slot. */
const CAPACITY_CONSUMING_STATUSES: FulfilmentStatus[] = [
  FulfilmentStatus.CONFIRMED,
  FulfilmentStatus.PICKED_UP,
  FulfilmentStatus.DELIVERED,
  FulfilmentStatus.NO_SHOW,
];

export async function getSlotLoad(timeSlotId: string): Promise<{ maxOrders: number; taken: number; soldOut: boolean }> {
  const slot = await prisma.timeSlot.findUniqueOrThrow({ where: { id: timeSlotId } });
  const taken = await prisma.order.count({
    where: { timeSlotId, fulfilmentStatus: { in: CAPACITY_CONSUMING_STATUSES } },
  });
  return { maxOrders: slot.maxOrders, taken, soldOut: taken >= slot.maxOrders };
}

/**
 * Re-checks slot capacity inside the same transaction used to create an order, so two
 * near-simultaneous requests can't both squeeze past a slot's max. Throws on sold-out.
 */
export async function assertSlotCapacityTx(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  timeSlotId: string
) {
  const slot = await tx.timeSlot.findUniqueOrThrow({ where: { id: timeSlotId } });
  const taken = await tx.order.count({
    where: { timeSlotId, fulfilmentStatus: { in: CAPACITY_CONSUMING_STATUSES } },
  });
  if (taken >= slot.maxOrders) {
    throw new Error("SLOT_SOLD_OUT");
  }
}
