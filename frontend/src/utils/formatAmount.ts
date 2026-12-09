/** Short names for the parser's units. Units not listed are shown as they are ("clove", "can"...). */
const SHORT_UNITS: Record<string, string> = {
  teaspoon: "tsp",
  tablespoon: "tbsp",
  "fluid ounce": "fl oz",
  milliliter: "ml",
  centiliter: "cl",
  deciliter: "dl",
  liter: "L",
  milligram: "mg",
  gram: "g",
  kilogram: "kg",
  ounce: "oz",
  pound: "lb",
};

/** Units that take an "s" when there's more than one: "2 cups", "3 cloves" (but "2 tbsp", "200 g"). */
const PLURAL_UNITS = new Set([
  "cup", "pint", "quart", "gallon", "pinch", "dash", "clove", "can", "package", "stick", "slice", "bunch",
  "sprig", "handful", "head", "piece", "jar", "bottle", "drop",
]);

const FRACTIONS: [number, string][] = [
  [1 / 8, "⅛"], [1 / 4, "¼"], [1 / 3, "⅓"], [3 / 8, "⅜"], [1 / 2, "½"], [5 / 8, "⅝"], [2 / 3, "⅔"], [3 / 4, "¾"], [7 / 8, "⅞"],
];

/** A number as a cook writes it: 1.5 -> "1½", 0.33 -> "⅓", 700 -> "700", 2.4 -> "2.4". */
export function formatNumber(n: number): string {
  const whole = Math.floor(n);
  const rest = n - whole;
  if (rest < 0.02) return String(whole);
  if (rest > 0.98) return String(whole + 1);
  const fraction = FRACTIONS.find(([value]) => Math.abs(rest - value) < 0.02)?.[1];
  if (fraction) return whole ? `${whole}${fraction}` : fraction;
  return String(Math.round(n * 10) / 10);
}

/** An amount: (1.5, "tablespoon") -> "1½ tbsp", (2, "cup") -> "2 cups", (3, null) -> "3". */
export function formatAmount(quantity: number | null, unit: string | null, quantityMax?: number | null): string {
  if (quantity == null) return "";
  const number = quantityMax != null ? `${formatNumber(quantity)}–${formatNumber(quantityMax)}` : formatNumber(quantity);
  if (!unit) return number;
  const plural = (quantityMax ?? quantity) > 1 && PLURAL_UNITS.has(unit);
  const name = SHORT_UNITS[unit] ?? (plural ? (/(ch|sh)$/.test(unit) ? `${unit}es` : `${unit}s`) : unit);
  return `${number} ${name}`;
}
