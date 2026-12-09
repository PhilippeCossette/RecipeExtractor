/**
 * Add up the amounts of one ingredient from several recipes.
 *
 *   combineQuantities([{ quantity: 1, unit: "tablespoon" }, { quantity: 1, unit: "teaspoon" }])
 *   -> [{ quantity: 4, unit: "teaspoon" }]   (same family, different units: shown in a unit that fits)
 *   combineQuantities([{ quantity: 2, unit: "cup" }, { quantity: 200, unit: "gram" }])
 *   -> [{ quantity: 2, unit: "cup" }, { quantity: 200, unit: "gram" }]   (volume and weight don't mix)
 *
 * Units are the parser's canonical names (services/ingredients/constants/units.js). No unit with a
 * number is a count ("2 eggs"). Amounts without a number ("salt to taste") are left out of the totals.
 * A range ("2-3 cloves") counts as its top, so you buy enough.
 */

/** Millilitres in one of each volume unit. */
const VOLUME_ML = {
  teaspoon: 4.92892,
  tablespoon: 14.7868,
  cup: 236.588,
  "fluid ounce": 29.5735,
  pint: 473.176,
  quart: 946.353,
  gallon: 3785.41,
  milliliter: 1,
  centiliter: 10,
  deciliter: 100,
  liter: 1000,
};
/** Grams in one of each weight unit. */
const MASS_G = { milligram: 0.001, gram: 1, kilogram: 1000, ounce: 28.3495, pound: 453.592 };

const METRIC = new Set(["milliliter", "centiliter", "deciliter", "liter", "milligram", "gram", "kilogram"]);

/** Rounds to 2 decimals, so 0.1 + 0.2 shows as 0.3. */
const round = (n) => Math.round(n * 100) / 100;

/** A volume in ml, in the unit a cook would write it in. Metric if any amount was metric. */
function niceVolume(ml, metric) {
  if (metric) return ml >= 1000 ? { quantity: round(ml / 1000), unit: "liter" } : { quantity: Math.round(ml), unit: "milliliter" };
  if (ml >= VOLUME_ML.cup / 4) return { quantity: round(ml / VOLUME_ML.cup), unit: "cup" };
  if (ml >= VOLUME_ML.tablespoon) return { quantity: round(ml / VOLUME_ML.tablespoon), unit: "tablespoon" };
  return { quantity: round(ml / VOLUME_ML.teaspoon), unit: "teaspoon" };
}

/** A weight in grams, in the unit a cook would write it in. Metric if any amount was metric. */
function niceMass(g, metric) {
  if (metric) return g >= 1000 ? { quantity: round(g / 1000), unit: "kilogram" } : { quantity: Math.round(g), unit: "gram" };
  return g >= MASS_G.pound ? { quantity: round(g / MASS_G.pound), unit: "pound" } : { quantity: round(g / MASS_G.ounce), unit: "ounce" };
}

/**
 * @param {{ quantity: number | null, quantityMax?: number | null, unit: string | null }[]} amounts
 * @returns {{ quantity: number, unit: string | null }[]} one total per kind of unit, biggest group first
 */
export function combineQuantities(amounts) {
  /** family -> { units: Set, sum (in base units, or in the unit itself), metric } */
  const groups = new Map();
  for (const { quantity, quantityMax, unit } of amounts) {
    const amount = quantityMax ?? quantity;
    if (amount == null || !Number.isFinite(amount) || amount <= 0) continue;
    const family = unit in VOLUME_ML ? "volume" : unit in MASS_G ? "mass" : `unit:${unit ?? ""}`;
    const base = family === "volume" ? amount * VOLUME_ML[unit] : family === "mass" ? amount * MASS_G[unit] : amount;
    const group = groups.get(family) ?? { units: new Set(), sum: 0, raw: 0, metric: false, count: 0 };
    group.units.add(unit);
    group.sum += base;
    group.raw += amount;
    group.metric ||= METRIC.has(unit);
    group.count++;
    groups.set(family, group);
  }

  return [...groups.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .map(([family, group]) => {
      const [only] = group.units;
      // All in one unit: keep it ("3 tablespoon", not "0.19 cup")
      if (group.units.size === 1) return { quantity: round(group.raw), unit: only };
      if (family === "volume") return niceVolume(group.sum, group.metric);
      if (family === "mass") return niceMass(group.sum, group.metric);
      return { quantity: round(group.raw), unit: only };
    });
}
