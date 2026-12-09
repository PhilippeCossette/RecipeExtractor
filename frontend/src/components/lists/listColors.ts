import { STACK_COLORS, stackColor } from "@/components/CardStack";

/** The colours a list can pick: the doodle pastels (same keys as the API's LIST_COLORS). */
export const LIST_COLORS = [
  { value: "pink", label: "Pink", className: STACK_COLORS[0] },
  { value: "sky", label: "Sky", className: STACK_COLORS[1] },
  { value: "mint", label: "Mint", className: STACK_COLORS[2] },
  { value: "lemon", label: "Lemon", className: STACK_COLORS[3] },
  { value: "lilac", label: "Lilac", className: STACK_COLORS[4] },
] as const;

export type ListColor = (typeof LIST_COLORS)[number]["value"];

export const LIST_COLOR_VALUES = LIST_COLORS.map((c) => c.value) as [ListColor, ...ListColor[]];

/** The list's own colour, or (when it has none) the pastel for its position in the stack. */
export function listColorKey(color: string | null | undefined, index: number): ListColor {
  const own = LIST_COLORS.find((c) => c.value === color);
  if (own) return own.value;
  return LIST_COLORS[Math.max(index, 0) % LIST_COLORS.length].value;
}

/** Background class for a list card or page. */
export function listColorClass(color: string | null | undefined, index: number) {
  return LIST_COLORS.find((c) => c.value === listColorKey(color, index))?.className ?? stackColor(index);
}

/** A random pastel for a new list, so new lists don't all look the same. */
export function randomListColor(): ListColor {
  return LIST_COLORS[Math.floor(Math.random() * LIST_COLORS.length)].value;
}
