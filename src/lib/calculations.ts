import Decimal from "decimal.js";

Decimal.set({
  precision: 20,
  rounding: Decimal.ROUND_HALF_UP,
});

export type DiscountTypeValue = "NONE" | "FIXED" | "PERCENTAGE";

export interface CalculationLineInput {
  quantity: number | string;
  unitPrice: number | string;
}

export interface CalculationInvoiceInput {
  items: CalculationLineInput[];
  discountType?: DiscountTypeValue;
  discountValue?: number | string;
  taxRate?: number | string;
  deliveryCharge?: number | string;
}

export interface CalculatedLineItem {
  quantity: number;
  unitPrice: string;
  lineTotal: string;
}

export interface CalculatedInvoiceTotals {
  items: CalculatedLineItem[];
  totalQuantity: number;
  subtotal: string;
  discountAmount: string;
  taxableAmount: string;
  taxAmount: string;
  deliveryCharge: string;
  grandTotal: string;
}

function toDecimal(value: number | string | undefined | null, fallback = "0"): Decimal {
  if (value === undefined || value === null || value === "") {
    return new Decimal(fallback);
  }
  const d = new Decimal(value);
  if (!d.isFinite()) {
    throw new Error(`Invalid numeric value: ${String(value)}`);
  }
  return d;
}

/**
 * Computes exact decimal-safe invoice line totals and grand total in LKR (2 decimal places).
 */
export function calculateInvoiceTotals(input: CalculationInvoiceInput): CalculatedInvoiceTotals {
  let totalQuantity = 0;
  let subtotal = new Decimal(0);

  const items: CalculatedLineItem[] = input.items.map((item) => {
    const qty = Math.max(0, Math.trunc(Number(item.quantity) || 0));
    const unitPrice = toDecimal(item.unitPrice).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    if (unitPrice.isNegative()) {
      throw new Error("Unit price cannot be negative");
    }

    const lineTotal = unitPrice.mul(qty).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    totalQuantity += qty;
    subtotal = subtotal.plus(lineTotal);

    return {
      quantity: qty,
      unitPrice: unitPrice.toFixed(2),
      lineTotal: lineTotal.toFixed(2),
    };
  });

  subtotal = subtotal.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  const discountType = input.discountType ?? "NONE";
  const rawDiscount = toDecimal(input.discountValue);
  let discountAmount = new Decimal(0);

  if (discountType === "FIXED") {
    discountAmount = Decimal.min(subtotal, Decimal.max(0, rawDiscount)).toDecimalPlaces(
      2,
      Decimal.ROUND_HALF_UP
    );
  } else if (discountType === "PERCENTAGE") {
    const pct = Decimal.min(100, Decimal.max(0, rawDiscount));
    discountAmount = subtotal.mul(pct).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  }

  const taxableAmount = Decimal.max(0, subtotal.minus(discountAmount)).toDecimalPlaces(
    2,
    Decimal.ROUND_HALF_UP
  );
  const taxRate = Decimal.max(0, toDecimal(input.taxRate));
  const taxAmount = taxableAmount.mul(taxRate).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const deliveryCharge = Decimal.max(0, toDecimal(input.deliveryCharge)).toDecimalPlaces(
    2,
    Decimal.ROUND_HALF_UP
  );

  const grandTotal = taxableAmount
    .plus(taxAmount)
    .plus(deliveryCharge)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  return {
    items,
    totalQuantity,
    subtotal: subtotal.toFixed(2),
    discountAmount: discountAmount.toFixed(2),
    taxableAmount: taxableAmount.toFixed(2),
    taxAmount: taxAmount.toFixed(2),
    deliveryCharge: deliveryCharge.toFixed(2),
    grandTotal: grandTotal.toFixed(2),
  };
}
