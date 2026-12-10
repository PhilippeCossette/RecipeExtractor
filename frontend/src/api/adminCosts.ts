import type { AdminStats, CostLog, CostSummary } from "@/types/admin";
import { apiRequest } from "./apiRequest";

/** GET /admin/stats?days= (admins only): users, requests, spend and recipes, per day and per user */
export function getAdminStats(days: number): Promise<AdminStats> {
  return apiRequest<AdminStats>(`/admin/stats?days=${days}`);
}

/** GET /admin/costs/summary?days= (admins only) */
export function getCostSummary(days: number): Promise<CostSummary> {
  return apiRequest<CostSummary>(`/admin/costs/summary?days=${days}`);
}

/** GET /admin/costs/requests?limit= (admins only) */
export async function listCostLogs(limit: number): Promise<CostLog[]> {
  const { requests } = await apiRequest<{ requests: CostLog[] }>(`/admin/costs/requests?limit=${limit}`);
  return requests;
}
