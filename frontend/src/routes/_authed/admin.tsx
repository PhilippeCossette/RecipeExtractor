import { useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { TopBar } from "@/components/TopBar";
import { CostTable } from "@/components/admin/CostTable";
import { DailyChart, RankedBars } from "@/components/admin/DailyChart";
import { PeriodForm } from "@/components/admin/PeriodForm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAdminStats, useCostLogs, useCostSummary } from "@/hooks/useAdminCosts";
import { isAdmin } from "@/lib/authClient";
import type { AdminDay, AdminUser, CostItem } from "@/types/admin";
import { formatUsd } from "@/utils";

const SearchSchema = z.object({
  days: z.coerce.number().int().min(1).max(366).catch(30),
});

export const Route = createFileRoute("/_authed/admin")({
  validateSearch: SearchSchema, // /admin?days=7
  beforeLoad: ({ context }) => {
    if (!isAdmin(context.session)) throw redirect({ to: "/home" }); // the API also refuses non-admins
  },
  component: AdminPage,
});

const SERVICE_LABELS: Record<string, string> = {
  claude: "Claude",
  scrapecreators: "ScrapeCreators",
  transcription: "OpenAI speech-to-text",
};
const serviceName = (service: string, model?: string | null) =>
  `${SERVICE_LABELS[service] ?? service}${model ? ` (${model})` : ""}`;
const describeItem = (item: CostItem) => `${serviceName(item.service, item.model)} ${formatUsd(item.usd)}`;

const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
const count = (n: number) => (n < 10_000 ? n.toLocaleString() : compact.format(n));
/** Money on an axis: whole dollars when it can, cents when the numbers are small. */
const axisUsd = (n: number) => (n === 0 ? "$0" : n >= 10 ? `$${compact.format(n)}` : `$${n.toFixed(n >= 1 ? 1 : 2)}`);
const dateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

/** How the app is used and what it costs: headline numbers, a chart per day, every user, and the latest requests. */
function AdminPage() {
  const { days } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const stats = useAdminStats(days);
  const costs = useCostSummary(days);
  const logs = useCostLogs(50);
  const s = stats.data;
  const c = costs.data;
  const points = (key: keyof Omit<AdminDay, "day">) => (s?.daily ?? []).map((d) => ({ day: d.day, value: d[key] }));

  return (
    <div className="flex flex-col gap-4">
      <TopBar title="Admin" backTo="/home" />

      {/* One filter, above everything it scopes */}
      <div className="flex items-center gap-3">
        <PeriodForm days={days} onChange={(value) => navigate({ search: { days: value } })} />
        {stats.isFetching && s ? <span className="text-muted-foreground text-xs">Updating...</span> : null}
      </div>

      {stats.isError ? <p className="text-destructive text-sm">{stats.error.message}</p> : null}
      {stats.isPending ? <p className="text-muted-foreground text-sm">Loading...</p> : null}

      {s ? (
        <>
          {/* Headline numbers */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              label="Total spent"
              value={formatUsd(s.requests.totalUsd)}
              hint={`${formatUsd(s.requests.total ? s.requests.totalUsd / s.requests.total : 0)} per request`}
              hero
            />
            <Stat
              label="Requests"
              value={count(s.requests.total)}
              hint={`${count(s.requests.paid)} paid · ${count(s.requests.failed)} failed`}
            />
            <Stat
              label="Users"
              value={count(s.users.total)}
              hint={`${count(s.users.newInPeriod)} new · ${count(s.users.active)} active`}
            />
            <Stat
              label="Recipes saved"
              value={count(s.recipes.total)}
              hint={`${count(s.recipes.newInPeriod)} new · ${count(s.lists.total)} lists`}
            />
          </div>

          {/* One measure per chart (never two scales on one) */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <DailyChart
              title="Spent per day"
              total={formatUsd(s.requests.totalUsd)}
              points={points("usd")}
              format={axisUsd}
              dim={stats.isPlaceholderData}
            />
            <DailyChart
              title="Requests per day"
              total={count(s.requests.total)}
              points={points("requests")}
              format={count}
              dim={stats.isPlaceholderData}
            />
            <DailyChart
              title="Active users per day"
              total={`${count(s.users.active)} in the period`}
              points={points("activeUsers")}
              format={count}
              dim={stats.isPlaceholderData}
            />
            <DailyChart
              title="Sign-ups per day"
              total={`${count(s.users.newInPeriod)} new`}
              points={points("signups")}
              format={count}
              dim={stats.isPlaceholderData}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <RankedBars
              title="Spent by service"
              rows={(c?.byService ?? []).map((r) => ({
                label: serviceName(r.service, r.model),
                detail: `${count(r.calls)} calls`,
                value: r.usd,
              }))}
              format={formatUsd}
              empty="No paid calls in this period."
              dim={costs.isPlaceholderData}
            />
            <RankedBars
              title="Spent by route"
              rows={(c?.byRoute ?? []).map((r) => ({ label: r.path, detail: `${count(r.requests)} requests`, value: r.usd }))}
              format={formatUsd}
              empty="No requests in this period."
              dim={costs.isPlaceholderData}
            />
          </div>
          {c?.incompletePrices ? (
            <p className="text-muted-foreground text-xs">
              {c.incompletePrices} request(s) used a model with no price in config/pricing.js; they count as $0.
            </p>
          ) : null}

          <UsersTable users={s.people} />
          <DailyTable daily={s.daily} />
        </>
      ) : null}

      <CostTable
        title="Latest requests"
        rows={logs.data ?? []}
        empty={logs.isPending ? "Loading..." : "No requests yet."}
        columns={[
          { header: "When", cell: (r) => dateTime(r.createdAt) },
          {
            header: "Route",
            cell: (r) => (
              <span className={r.status >= 400 ? "text-destructive" : undefined}>
                {r.path} ({r.status})
              </span>
            ),
          },
          { header: "User", cell: (r) => r.userEmail ?? "Signed out" },
          {
            header: "Calls",
            cell: (r) => (
              <span className="text-muted-foreground text-xs">{r.items.map(describeItem).join(" + ") || "free"}</span>
            ),
          },
          { header: "Time", cell: (r) => `${(r.durationMs / 1000).toFixed(1)}s`, align: "right" },
          { header: "Cost", cell: (r) => formatUsd(r.totalUsd), align: "right" },
        ]}
      />
    </div>
  );
}

/** A headline number. The page's lead figure (`hero`) is bigger. */
function Stat({ label, value, hint, hero }: { label: string; value: string; hint?: string; hero?: boolean }) {
  return (
    <Card className="gap-1 py-4">
      <CardHeader className="px-4">
        <CardDescription>{label}</CardDescription>
        <CardTitle className={hero ? "text-4xl" : "text-3xl"}>{value}</CardTitle>
      </CardHeader>
      {hint ? <CardContent className="text-muted-foreground px-4 text-xs">{hint}</CardContent> : null}
    </Card>
  );
}

const SORTS = {
  spent: { label: "Most spent", by: (a: AdminUser, b: AdminUser) => b.usd - a.usd || b.requests - a.requests },
  newest: { label: "Newest", by: (a: AdminUser, b: AdminUser) => b.createdAt.localeCompare(a.createdAt) },
  recipes: { label: "Most recipes", by: (a: AdminUser, b: AdminUser) => b.recipes - a.recipes },
  active: {
    label: "Last active",
    by: (a: AdminUser, b: AdminUser) => (b.lastActive ?? "").localeCompare(a.lastActive ?? ""),
  },
} as const;

/** Every user: who, when they joined, what they saved, and their requests and spend in the period. */
function UsersTable({ users }: { users: AdminUser[] }) {
  const [sort, setSort] = useState<keyof typeof SORTS>("spent");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const rows = users
    .filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
    .sort(SORTS[sort].by);

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center gap-3">
        <CardTitle className="mr-auto">Users ({users.length})</CardTitle>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name or email"
          aria-label="Search users"
          className="border-input h-9 w-48 rounded-md border bg-transparent px-3 text-sm"
        />
        <div className="flex flex-wrap gap-1">
          {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((key) => (
            <Button
              key={key}
              size="sm"
              variant={sort === key ? "default" : "outline"}
              aria-pressed={sort === key}
              onClick={() => setSort(key)}
            >
              {SORTS[key].label}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="px-0 sm:px-6">
        <CostTable
          bare
          title="Users"
          rows={rows}
          empty={q ? "No user matches." : "No users yet."}
          columns={[
            {
              header: "User",
              cell: (u) => (
                <div className="flex min-w-40 flex-col">
                  <span className="flex items-center gap-1.5 font-medium">
                    {u.name}
                    {u.role === "admin" ? <Badge variant="secondary">admin</Badge> : null}
                  </span>
                  <span className="text-muted-foreground text-xs">{u.email}</span>
                </div>
              ),
            },
            { header: "Joined", cell: (u) => date(u.createdAt) },
            { header: "Recipes", cell: (u) => u.recipes, align: "right" },
            { header: "Lists", cell: (u) => u.lists, align: "right" },
            { header: "Requests", cell: (u) => u.requests, align: "right" },
            { header: "Spent", cell: (u) => formatUsd(u.usd), align: "right" },
            { header: "Last active", cell: (u) => (u.lastActive ? dateTime(u.lastActive) : "-"), align: "right" },
          ]}
        />
      </CardContent>
    </Card>
  );
}

/** The charts' numbers as a table, newest day first, for exact values. Closed by default. */
function DailyTable({ daily }: { daily: AdminDay[] }) {
  return (
    <details className="group">
      <summary className="text-muted-foreground hover:text-foreground cursor-pointer text-sm font-semibold">
        The numbers per day
      </summary>
      <div className="mt-3">
        <CostTable
          title="Per day"
          rows={[...daily].reverse()}
          columns={[
            { header: "Day", cell: (d) => date(`${d.day}T12:00:00Z`) },
            { header: "Spent", cell: (d) => formatUsd(d.usd), align: "right" },
            { header: "Requests", cell: (d) => d.requests, align: "right" },
            { header: "Active users", cell: (d) => d.activeUsers, align: "right" },
            { header: "Sign-ups", cell: (d) => d.signups, align: "right" },
            { header: "Recipes saved", cell: (d) => d.recipes, align: "right" },
          ]}
        />
      </div>
    </details>
  );
}
