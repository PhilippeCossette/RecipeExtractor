import { sql } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const round = (n) => Math.round(Number(n ?? 0) * 1_000_000) / 1_000_000;
const rowsOf = (result) => result.rows ?? result;
const dayKey = (date) => date.toISOString().slice(0, 10);

/** Every day of the period, oldest first, as "YYYY-MM-DD" (UTC, like the stored timestamps). */
function periodDays(days) {
  const today = Date.now();
  return Array.from({ length: days }, (_, i) => dayKey(new Date(today - (days - 1 - i) * DAY_MS)));
}

/** { "YYYY-MM-DD": row } from rows that have a `day` column. */
const byDayKey = (rows) => Object.fromEntries(rowsOf(rows).map((r) => [r.day, r]));

/**
 * The admin dashboard over the last `days` days:
 * headline numbers (users, spend, requests, recipes), one row per day for the charts
 * (zeros on quiet days so the bars line up), and every user with what they did and cost.
 */
export async function getAdminStats({ days }) {
  const db = getDb();
  const { apiRequest, user, recipe, recipeList } = schema;
  const since = new Date(Date.now() - days * DAY_MS);
  const chartSince = new Date(`${periodDays(days)[0]}T00:00:00.000Z`); // start of the first charted day
  const day = (column) => sql`to_char(date_trunc('day', ${column}), 'YYYY-MM-DD')`;

  const [[users], [requests], [recipes], [lists]] = await Promise.all([
    db
      .select({
        total: sql`count(*)::int`,
        newInPeriod: sql`(count(*) filter (where ${user.createdAt} >= ${since}))::int`,
        admins: sql`(count(*) filter (where ${user.role} = 'admin'))::int`,
      })
      .from(user),
    db
      .select({
        total: sql`count(*)::int`,
        paid: sql`(count(*) filter (where ${apiRequest.totalUsd} > 0))::int`,
        failed: sql`(count(*) filter (where ${apiRequest.status} >= 400))::int`,
        usd: sql`coalesce(sum(${apiRequest.totalUsd}), 0)`,
        activeUsers: sql`count(distinct ${apiRequest.userId})::int`,
        avgMs: sql`coalesce(avg(${apiRequest.durationMs}), 0)`,
      })
      .from(apiRequest)
      .where(sql`${apiRequest.createdAt} >= ${since}`),
    db
      .select({
        total: sql`count(*)::int`,
        newInPeriod: sql`(count(*) filter (where ${recipe.createdAt} >= ${since}))::int`,
      })
      .from(recipe),
    db.select({ total: sql`count(*)::int` }).from(recipeList),
  ]);

  const [usageByDay, signupsByDay, recipesByDay] = await Promise.all([
    db.execute(sql`
      select ${day(apiRequest.createdAt)} as day,
             count(*)::int as requests,
             coalesce(sum(${apiRequest.totalUsd}), 0) as usd,
             count(distinct ${apiRequest.userId})::int as active_users
      from ${apiRequest}
      where ${apiRequest.createdAt} >= ${chartSince}
      group by 1`),
    db.execute(sql`
      select ${day(user.createdAt)} as day, count(*)::int as n
      from ${user}
      where ${user.createdAt} >= ${chartSince}
      group by 1`),
    db.execute(sql`
      select ${day(recipe.createdAt)} as day, count(*)::int as n
      from ${recipe}
      where ${recipe.createdAt} >= ${chartSince}
      group by 1`),
  ]);
  const usage = byDayKey(usageByDay);
  const signups = byDayKey(signupsByDay);
  const saved = byDayKey(recipesByDay);

  // Every user: all-time recipes and lists, plus requests and spend in the period.
  const people = await db.execute(sql`
    select u.id, u.name, u.email, u.role,
           to_char(u.created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at,
           (select count(*)::int from ${recipe} r where r.user_id = u.id) as recipes,
           (select count(*)::int from ${recipeList} l where l.owner_id = u.id) as lists,
           coalesce(a.requests, 0)::int as requests,
           coalesce(a.usd, 0) as usd,
           to_char(a.last_active, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as last_active
    from ${user} u
    left join (
      select user_id, count(*) as requests, sum(total_usd) as usd, max(created_at) as last_active
      from ${apiRequest}
      where created_at >= ${since}
      group by user_id
    ) a on a.user_id = u.id
    order by coalesce(a.usd, 0) desc, u.created_at desc
    limit 500`);

  return {
    days,
    since: since.toISOString(),
    users: { total: users.total, newInPeriod: users.newInPeriod, admins: users.admins, active: requests.activeUsers },
    requests: {
      total: requests.total,
      paid: requests.paid,
      failed: requests.failed,
      totalUsd: round(requests.usd),
      avgMs: Math.round(Number(requests.avgMs)),
    },
    recipes: { total: recipes.total, newInPeriod: recipes.newInPeriod },
    lists: { total: lists.total },
    daily: periodDays(days).map((d) => ({
      day: d,
      requests: Number(usage[d]?.requests ?? 0),
      usd: round(usage[d]?.usd),
      activeUsers: Number(usage[d]?.active_users ?? 0),
      signups: Number(signups[d]?.n ?? 0),
      recipes: Number(saved[d]?.n ?? 0),
    })),
    people: rowsOf(people).map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      role: r.role,
      createdAt: r.created_at, // stored in UTC, sent as ISO
      recipes: Number(r.recipes),
      lists: Number(r.lists),
      requests: Number(r.requests),
      usd: round(r.usd),
      lastActive: r.last_active ?? null,
    })),
  };
}
