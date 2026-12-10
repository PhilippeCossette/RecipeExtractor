import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getUpdates, markCartSeen, markListSeen } from "@/api/updates";
import { LISTS_KEY } from "@/hooks/useLists";

export const UPDATES_KEY = ["updates"] as const;

/** How often (ms) the tab dots check for what others added. They also check when the app comes back into view. */
const POLL_MS = 60_000;

/**
 * The dots on the Cart and Lists tabs: how many recipes other people added since you last opened them.
 * Checked every minute and whenever the app comes back into view.
 */
export function useUpdates() {
  return useQuery({
    queryKey: UPDATES_KEY,
    queryFn: getUpdates,
    refetchInterval: POLL_MS,
    refetchOnWindowFocus: true,
  });
}

/**
 * Opening the cart: what others added stops being new. The page still shows this visit's "New"
 * stickers (the cart isn't refetched for it), only the tab dot goes.
 */
export function useMarkCartSeen(ready: boolean) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!ready) return;
    markCartSeen()
      .then(() => queryClient.invalidateQueries({ queryKey: UPDATES_KEY }))
      .catch(() => {}); // only a dot: try again next visit
  }, [ready, queryClient]);
}

/** Opening a list: same as the cart, and its card on /lists stops saying "new". */
export function useMarkListSeen(listId: string, ready: boolean) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!ready) return;
    markListSeen(listId)
      .then(() =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: UPDATES_KEY }),
          // Only the lists overview (its "new" stickers), not this list's own page
          queryClient.invalidateQueries({ queryKey: LISTS_KEY, exact: true }),
        ]),
      )
      .catch(() => {});
  }, [listId, ready, queryClient]);
}
