import type {
  DiscountRule,
  PricingCalculation,
  Product,
  QuoteConfigLine,
} from "@/types/pos";

export interface SelectedItemInput {
  productId: string;
  quantity: number;
}

export function isProductCompatibleWithTerminal(
  product: Product,
  terminal: Product | null | undefined
): boolean {
  if (!terminal) return true;
  if (!product.compatibilities || product.compatibilities.length === 0) {
    return true;
  }
  if (product.compatibilities.includes("universal")) {
    return true;
  }
  if (!terminal.compatibilities || terminal.compatibilities.length === 0) {
    return true;
  }
  return product.compatibilities.some((tag) =>
    terminal.compatibilities.includes(tag)
  );
}

export function computeBestDiscount(
  subtotalXof: number,
  terminalCount: number,
  discountRules: DiscountRule[],
  packOverridePercent?: number
): { percent: number; amountXof: number; label: string | null } {
  let bestPercent = 0;
  let bestLabel: string | null = null;

  for (const rule of discountRules) {
    if (!rule.isActive) continue;
    const meetsAmount = subtotalXof >= rule.minAmountXof;
    const meetsTerminals = terminalCount >= rule.minTerminals;
    if (meetsAmount && meetsTerminals && rule.discountPercent > bestPercent) {
      bestPercent = rule.discountPercent;
      bestLabel = rule.label;
    }
  }

  if (
    packOverridePercent &&
    packOverridePercent > bestPercent &&
    subtotalXof > 0
  ) {
    bestPercent = packOverridePercent;
    bestLabel = `Remise Pack Secteur (-${packOverridePercent}%)`;
  }

  const amountXof = Math.round((subtotalXof * bestPercent) / 100);
  return {
    percent: bestPercent,
    amountXof,
    label: bestPercent > 0 ? bestLabel : null,
  };
}

export function calculateConfiguratorPricing(params: {
  terminalId: string | null;
  terminalQty: number;
  selectedPeripherals: SelectedItemInput[];
  softwareId: string | null;
  selectedServiceIds: string[];
  products: Product[];
  discountRules: DiscountRule[];
  packOverridePercent?: number;
}): PricingCalculation {
  const productMap = new Map(params.products.map((p) => [p.id, p]));
  const lines: QuoteConfigLine[] = [];

  let terminalCount = 0;
  let hardwareSubtotalXof = 0;
  let softwareServicesSubtotalXof = 0;

  if (params.terminalId) {
    const terminal = productMap.get(params.terminalId);
    const qty = Math.max(1, Math.min(50, Math.floor(params.terminalQty || 1)));
    if (terminal) {
      const lineTotal = terminal.priceXof * qty;
      terminalCount += qty;
      hardwareSubtotalXof += lineTotal;
      lines.push({
        productId: terminal.id,
        title: terminal.title,
        group: "terminal",
        quantity: qty,
        unitPriceXof: terminal.priceXof,
        lineTotalXof: lineTotal,
      });
    }
  }

  for (const item of params.selectedPeripherals) {
    const qty = Math.max(0, Math.min(100, Math.floor(item.quantity || 0)));
    if (qty <= 0) continue;
    const prod = productMap.get(item.productId);
    if (!prod) continue;
    const lineTotal = prod.priceXof * qty;
    const group = prod.configuratorType || "peripheral";
    if (group === "software" || group === "service") {
      softwareServicesSubtotalXof += lineTotal;
    } else {
      hardwareSubtotalXof += lineTotal;
    }
    lines.push({
      productId: prod.id,
      title: prod.title,
      group,
      quantity: qty,
      unitPriceXof: prod.priceXof,
      lineTotalXof: lineTotal,
    });
  }

  if (params.softwareId) {
    const sw = productMap.get(params.softwareId);
    if (sw) {
      const qty = Math.max(1, terminalCount || 1);
      // Suite Fox / Odoo / Sage : licence de base + 50% par poste additionnel pour rester juste en multi-caisses
      const effectiveQty = qty > 1 && sw.id === "prod-sw-suite-fox" ? qty : 1;
      const lineTotal = sw.priceXof * effectiveQty;
      softwareServicesSubtotalXof += lineTotal;
      lines.push({
        productId: sw.id,
        title: sw.title,
        group: "software",
        quantity: effectiveQty,
        unitPriceXof: sw.priceXof,
        lineTotalXof: lineTotal,
      });
    }
  }

  const uniqueServiceIds = Array.from(new Set(params.selectedServiceIds));
  for (const serviceId of uniqueServiceIds) {
    const srv = productMap.get(serviceId);
    if (!srv) continue;
    // Eviter les doublons si l'onduleur a déjà été sélectionné dans les périphériques
    if (lines.some((l) => l.productId === srv.id)) continue;
    const lineTotal = srv.priceXof;
    if (srv.configuratorType === "ups") {
      hardwareSubtotalXof += lineTotal;
    } else {
      softwareServicesSubtotalXof += lineTotal;
    }
    lines.push({
      productId: srv.id,
      title: srv.title,
      group: srv.configuratorType || "service",
      quantity: 1,
      unitPriceXof: srv.priceXof,
      lineTotalXof: lineTotal,
    });
  }

  const subtotalXof = hardwareSubtotalXof + softwareServicesSubtotalXof;
  const discount = computeBestDiscount(
    subtotalXof,
    terminalCount,
    params.discountRules,
    params.packOverridePercent
  );

  return {
    lines,
    terminalCount,
    hardwareSubtotalXof,
    softwareServicesSubtotalXof,
    subtotalXof,
    discountPercent: discount.percent,
    discountXof: discount.amountXof,
    discountLabel: discount.label,
    estimatedTotalXof: Math.max(0, subtotalXof - discount.amountXof),
  };
}
