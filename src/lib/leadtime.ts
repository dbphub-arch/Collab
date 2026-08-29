import { LeadTimeMode } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Platform-wide floor: no merchant or product can require less than this many hours' notice. */
export const PLATFORM_MIN_LEAD_HOURS = Math.max(
  24,
  Number(process.env.PLATFORM_MIN_LEAD_HOURS ?? 24)
);

export type LeadTimeRuleLike = {
  mode: LeadTimeMode;
  minLeadHours: number;
  fixedDates: Date[];
};

/** Clamp a merchant-configured rolling lead time to the platform floor. Never trust client input directly. */
export function clampLeadHours(hours: number): number {
  if (!Number.isFinite(hours)) return PLATFORM_MIN_LEAD_HOURS;
  return Math.max(Math.round(hours), PLATFORM_MIN_LEAD_HOURS);
}

function sameCalendarDate(a: Date, b: Date): boolean {
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
}

/**
 * Whether a specific fulfilment instant (a slot's start time on a given date) can be booked
 * right now under the given rule. This is the single source of truth for lead-time enforcement —
 * used both when listing availability and when validating an order at creation time server-side.
 */
export function isSlotOrderable(
  rule: LeadTimeRuleLike,
  slotDateTime: Date,
  now: Date = new Date()
): boolean {
  if (rule.mode === LeadTimeMode.FIXED_DATES) {
    const matchesFixedDate = rule.fixedDates.some((d) => sameCalendarDate(d, slotDateTime));
    if (!matchesFixedDate) return false;
    const floorMs = PLATFORM_MIN_LEAD_HOURS * 60 * 60 * 1000;
    return slotDateTime.getTime() - now.getTime() >= floorMs;
  }

  const floorMs = clampLeadHours(rule.minLeadHours) * 60 * 60 * 1000;
  return slotDateTime.getTime() - now.getTime() >= floorMs;
}

const DEFAULT_RULE: LeadTimeRuleLike = {
  mode: LeadTimeMode.ROLLING,
  minLeadHours: PLATFORM_MIN_LEAD_HOURS,
  fixedDates: [],
};

/**
 * Resolves the rule that governs a given product: its own override if one exists,
 * otherwise the merchant's store-wide default, otherwise the hard platform default.
 */
export async function getEffectiveLeadTimeRule(
  merchantId: string,
  productId?: string | null
): Promise<LeadTimeRuleLike> {
  if (productId) {
    const productRule = await prisma.leadTimeRule.findUnique({ where: { productId } });
    if (productRule && productRule.merchantId === merchantId) return productRule;
  }
  const storeRule = await prisma.leadTimeRule.findFirst({
    where: { merchantId, productId: null },
  });
  return storeRule ?? DEFAULT_RULE;
}
