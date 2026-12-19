export type CreditUsageCosts = {
  standard: number;
  creative: number;
};

export type PricingCreditUsageCounts = {
  standard: number;
  creative: number;
};

export function estimateCreditGenerations(
  credits: number | null | undefined,
  costPerGeneration: number
): number {
  if (
    typeof credits !== "number" ||
    !Number.isFinite(credits) ||
    credits <= 0
  ) {
    return 0;
  }
  if (!Number.isFinite(costPerGeneration) || costPerGeneration <= 0) {
    return 0;
  }
  return Math.floor(credits / costPerGeneration);
}

export function getMonthlyCreditEquivalent(
  credits: number | null | undefined,
  validMonths: number | null | undefined
): number | undefined {
  if (typeof credits !== "number" || !Number.isFinite(credits) || credits <= 0) {
    return undefined;
  }
  if (typeof validMonths === "number" && validMonths > 1) {
    return credits / validMonths;
  }
  return credits;
}

export function getPricingCreditUsageCounts(
  credits: number | null | undefined,
  costs: CreditUsageCosts
): PricingCreditUsageCounts | null {
  const standard = estimateCreditGenerations(credits, costs.standard);
  const creative = estimateCreditGenerations(credits, costs.creative);

  if (standard <= 0 && creative <= 0) {
    return null;
  }

  return { standard, creative };
}

export function getCreditPrice(
  amountCents: number | null | undefined,
  credits: number | null | undefined
): number | null {
  if (
    typeof amountCents !== "number" ||
    !Number.isFinite(amountCents) ||
    amountCents <= 0
  ) {
    return null;
  }
  if (typeof credits !== "number" || !Number.isFinite(credits) || credits <= 0) {
    return null;
  }
  return amountCents / 100 / credits;
}

export function formatCreditPrice(price: number): string {
  const fixed = price.toFixed(6).replace(/0+$/, "");
  return `$${fixed.endsWith(".") ? fixed.slice(0, -1) : fixed}`;
}
