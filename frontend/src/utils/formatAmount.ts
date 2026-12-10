/** Short forms for the parser's unit names (services/ingredients/constants/units.js on the backend). */
const SHORT: Record<string, string> = {
  tablespoon: "tbsp",
  teaspoon: "tsp",
  gram: "g",
  kilogram: "kg",
  milligram: "mg",
  milliliter: "ml",
  centiliter: "cl",
  deciliter: "dl",
  liter: "L",
  ounce: "oz",
  "fluid ounce": "fl oz",
  pound: "lb",
};

/** Units whose plural adds "es". */
const ES_PLURAL = new Set(["pinch", "dash", "bunch"]);

/** Common fractions as their own characters: 0.25 -> "¼". */
const FRACTIONS: [number, string][] = [
  [1 / 8, "⅛"],
  [1 / 4, "¼"],
  [1 / 3, "⅓"],
  [3 / 8, "⅜"],
  [1 / 2, "½"],
  [5 / 8, "⅝"],
  [2 / 3, "⅔"],
  [3 / 4, "¾"],
  [7 / 8, "⅞"],
];

/** 0.25 -> "¼", 1.5 -> "1½", 2 -> "2", 0.4 -> "0.4", 750 -> "750". */
export function formatNumber(n: number) {
  const whole = Math.floor(n);
  const rest = n - whole;
  if (rest < 0.01) return String(whole);
  const fraction = FRACTIONS.find(([value]) => Math.abs(rest - value) < 0.02);
  if (fraction) return whole ? `${whole}${fraction[1]}` : fraction[1];
  return String(Math.round(n * 100) / 100);
}

/** The unit as people write it: "tbsp", "g", "2 cups", "3 cloves". */
function formatUnit(unit: string, amount: number) {
  if (SHORT[unit]) return SHORT[unit];
  if (amount <= 1) return unit;
  return ES_PLURAL.has(unit) ? `${unit}es` : `${unit}s`;
}

/**
 * An amount for display: "¼ cup", "1½ tbsp", "2–3 cloves", "3" (a count, no unit).
 * Null when there's no quantity ("salt to taste").
 */
export function formatAmount({
  quantity,
  quantityMax = null,
  unit,
}: {
  quantity: number | null;
  quantityMax?: number | null;
  unit: string | null;
}) {
  if (quantity == null) return null;
  const number = quantityMax != null && quantityMax !== quantity
    ? `${formatNumber(quantity)}–${formatNumber(quantityMax)}`
    : formatNumber(quantity);
  return unit ? `${number} ${formatUnit(unit, quantityMax ?? quantity)}` : number;
}
