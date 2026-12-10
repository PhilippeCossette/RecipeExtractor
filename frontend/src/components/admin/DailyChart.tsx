import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "cn";

export type ChartPoint = { day: string; value: number };

const dateLabel = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });

/** A clean top for the axis: 1, 2, 2.5 or 5 times a power of ten, at or above the largest value. */
function niceMax(max: number) {
  if (max <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * power >= max) ?? 10;
  return step * power;
}

/** Past two months a bar per day gets too thin, so days are summed into weeks (the last week ends today). */
function bucket(points: ChartPoint[]) {
  if (points.length <= 62) return points.map((p) => ({ ...p, label: dateLabel(p.day) }));
  const weeks: (ChartPoint & { label: string })[] = [];
  for (let end = points.length; end > 0; end -= 7) {
    const week = points.slice(Math.max(0, end - 7), end);
    weeks.unshift({
      day: week[0].day,
      value: week.reduce((sum, p) => sum + p.value, 0),
      label: `Week of ${dateLabel(week[0].day)}`,
    });
  }
  return weeks;
}

/**
 * One measure over the period as columns (one series, so no legend: the title says what it is).
 * The headline total sits top right. Hover or focus a column for its exact value.
 */
export function DailyChart({
  title,
  total,
  points,
  format,
  dim,
}: {
  title: string;
  total: string;
  points: ChartPoint[];
  format: (value: number) => string;
  dim?: boolean; // a new period is loading: keep the old chart, faded
}) {
  const [active, setActive] = useState<number | null>(null);
  const bars = bucket(points);
  const top = niceMax(Math.max(0, ...bars.map((b) => b.value)));
  const ticks = [top, top / 2, 0];
  const hovered = active === null ? null : bars[active];

  return (
    <Card className={cn("gap-3 py-4 transition-opacity", dim && "opacity-60")}>
      <CardHeader className="px-4">
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-2xl">{total}</CardTitle>
      </CardHeader>
      <CardContent className="px-4">
        <div className="flex gap-2">
          {/* Y axis: three clean ticks */}
          <div className="text-muted-foreground flex h-36 flex-col justify-between text-right text-[10px] tabular-nums">
            {ticks.map((t) => (
              <span key={t} className="-my-1.5 leading-3">
                {format(t)}
              </span>
            ))}
          </div>
          <div className="relative h-36 min-w-0 flex-1">
            {/* Hairline grid, behind the columns */}
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden>
              {ticks.map((t) => (
                <div key={t} className="border-border border-t" />
              ))}
            </div>
            <ul className="absolute inset-0 flex items-stretch gap-[2px]" onPointerLeave={() => setActive(null)}>
              {bars.map((b, i) => (
                <li
                  key={b.day}
                  tabIndex={0}
                  aria-label={`${b.label}: ${format(b.value)}`}
                  onPointerEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  className={cn(
                    "relative flex flex-1 items-end justify-center rounded-sm outline-none",
                    active === i && "bg-muted/70",
                    "focus-visible:ring-ring focus-visible:ring-2"
                  )}
                >
                  {b.value > 0 ? (
                    <span
                      className="block w-full max-w-6 rounded-t-[4px] bg-(--chart-1)"
                      style={{ height: `max(2px, ${(b.value / top) * 100}%)` }}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
            {hovered ? (
              <div
                role="status"
                className="bg-popover text-popover-foreground pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-lg border px-2.5 py-1.5 text-xs whitespace-nowrap shadow-md"
                style={{ left: `clamp(3rem, ${((active! + 0.5) / bars.length) * 100}%, calc(100% - 3rem))` }}
              >
                <div className="font-semibold tabular-nums">{format(hovered.value)}</div>
                <div className="text-muted-foreground">{hovered.label}</div>
              </div>
            ) : null}
          </div>
        </div>
        {/* X axis: first, middle and last date */}
        <div className="text-muted-foreground mt-1.5 flex justify-between pl-10 text-[10px]">
          {[bars[0], bars[Math.floor(bars.length / 2)], bars.at(-1)].map((b, i) =>
            b ? <span key={i}>{dateLabel(b.day)}</span> : null
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Ranked bars, one per row, largest first, all in the one accent hue: a name, a bar and its
 * value at the tip. For "what makes up the total" (spend by service).
 */
export function RankedBars({
  title,
  rows,
  format,
  empty = "Nothing yet.",
  dim,
}: {
  title: string;
  rows: { label: string; detail?: string; value: number }[];
  format: (value: number) => string;
  empty?: string;
  dim?: boolean;
}) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  return (
    <Card className={cn("gap-3 py-4 transition-opacity", dim && "opacity-60")}>
      <CardHeader className="px-4">
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="px-4">
        {rows.length === 0 ? (
          <p className="text-muted-foreground text-sm">{empty}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {rows.map((r) => (
              <li key={`${r.label}${r.detail ?? ""}`} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">{r.label}</span>
                  {r.detail ? <span className="text-muted-foreground ml-auto shrink-0 text-xs">{r.detail}</span> : null}
                  <span className="shrink-0 font-semibold tabular-nums">{format(r.value)}</span>
                </div>
                <div className="bg-muted h-2 rounded-full">
                  <div
                    className="h-2 rounded-full bg-(--chart-1)"
                    style={{ width: max ? `max(4px, ${(r.value / max) * 100}%)` : 0 }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
