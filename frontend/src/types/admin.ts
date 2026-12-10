/** GET /admin/costs/summary */
export type CostSummary = {
  days: number;
  since: string;
  totalUsd: number;
  requests: number;
  paidRequests: number;
  incompletePrices: number;
  byService: {
    service: string;
    model: string | null;
    calls: number;
    usd: number;
    credits?: number;
    inputTokens?: number;
    outputTokens?: number;
  }[];
  byDay: { day: string; usd: number; requests: number }[];
  byRoute: { path: string; usd: number; requests: number }[];
  byUser: { userId: string | null; email: string | null; name: string | null; usd: number; requests: number }[];
};

/** One paid call inside a request. */
export type CostItem = { service: string; usd: number | null; model?: string; credits?: number; detail?: string };

/** GET /admin/costs/requests */
export type CostLog = {
  id: string;
  createdAt: string;
  method: string;
  path: string;
  status: number;
  durationMs: number;
  url: string | null;
  totalUsd: number;
  complete: boolean;
  items: CostItem[];
  userEmail: string | null;
};

/** One day of the admin charts (zeros on quiet days). */
export type AdminDay = {
  day: string; // YYYY-MM-DD
  requests: number;
  usd: number;
  activeUsers: number;
  signups: number;
  recipes: number;
};

/** One user on the admin page: all-time recipes and lists, requests and spend in the period. */
export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
  recipes: number;
  lists: number;
  requests: number;
  usd: number;
  lastActive: string | null;
};

/** GET /admin/stats */
export type AdminStats = {
  days: number;
  since: string;
  users: { total: number; newInPeriod: number; admins: number; active: number };
  requests: { total: number; paid: number; failed: number; totalUsd: number; avgMs: number };
  recipes: { total: number; newInPeriod: number };
  lists: { total: number };
  daily: AdminDay[];
  people: AdminUser[];
};
