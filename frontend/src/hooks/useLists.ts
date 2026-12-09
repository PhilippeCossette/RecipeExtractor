import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  acceptInvite,
  addRecipeToList,
  createInvite,
  createList,
  deleteList,
  getInvite,
  getList,
  getLists,
  removeMember,
  removeRecipeFromList,
  revokeInvite,
  setMemberRole,
  updateList,
  type ListInput,
} from "@/api/lists";

export const LISTS_KEY = ["lists"] as const;

/** All of the user's lists (with counts). Also used by route loaders, so a page opens with its data. */
export const listsQuery = () => queryOptions({ queryKey: LISTS_KEY, queryFn: getLists });

/** One list with its recipes. */
export const listQuery = (id: string) => queryOptions({ queryKey: [...LISTS_KEY, id], queryFn: () => getList(id) });

export function useLists() {
  return useQuery(listsQuery());
}

export function useList(id: string) {
  return useQuery(listQuery(id));
}

/** After any list change: lists, the list pages and saved recipes (their "in lists") may be stale. */
function useRefreshLists() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: LISTS_KEY }),
      queryClient.invalidateQueries({ queryKey: ["saved-recipes"] }),
    ]);
}

export function useCreateList() {
  const refresh = useRefreshLists();
  return useMutation({ mutationFn: (input: ListInput) => createList(input), onSuccess: refresh });
}

export function useUpdateList(id: string) {
  const refresh = useRefreshLists();
  return useMutation({ mutationFn: (changes: Partial<ListInput>) => updateList(id, changes), onSuccess: refresh });
}

/**
 * Delete a list, then call `leave` (e.g. navigate to /lists) BEFORE the cache is refreshed:
 * refreshing while the deleted list's page is still open would refetch it and get a 404.
 */
export function useDeleteList({ leave }: { leave: () => Promise<unknown> }) {
  const queryClient = useQueryClient();
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: (id: string) => deleteList(id),
    onSuccess: async (_, id) => {
      await leave();
      queryClient.removeQueries({ queryKey: [...LISTS_KEY, id], exact: true });
      await refresh();
    },
  });
}

/** Put a recipe in a list, or take it out. */
export function useSetRecipeInList() {
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: ({ listId, recipeId, inList }: { listId: string; recipeId: string; inList: boolean }) =>
      inList ? addRecipeToList(listId, recipeId) : removeRecipeFromList(listId, recipeId),
    onSuccess: refresh,
  });
}

/** The list's invite link token (owner): made on first use, then the same one until it's turned off. */
export function useCreateInvite(listId: string) {
  const refresh = useRefreshLists();
  return useMutation({ mutationFn: () => createInvite(listId), onSuccess: refresh });
}

/** Turn the invite link off (owner). */
export function useRevokeInvite(listId: string) {
  const refresh = useRefreshLists();
  return useMutation({ mutationFn: () => revokeInvite(listId), onSuccess: refresh });
}

/** Make a member a viewer or an editor (owner). */
export function useSetMemberRole(listId: string) {
  const refresh = useRefreshLists();
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: "viewer" | "editor" }) => setMemberRole(listId, userId, role),
    onSuccess: refresh,
  });
}

/** Remove someone (owner), or leave the list (your own id). */
export function useRemoveMember(listId: string) {
  const refresh = useRefreshLists();
  return useMutation({ mutationFn: (userId: string) => removeMember(listId, userId), onSuccess: refresh });
}

/** What an invite link opens, before joining. */
export const inviteQuery = (token: string) =>
  queryOptions({ queryKey: ["invite", token], queryFn: () => getInvite(token), retry: false });

export function useInvite(token: string) {
  return useQuery(inviteQuery(token));
}

/** Join a list through its invite link. */
export function useAcceptInvite() {
  const refresh = useRefreshLists();
  return useMutation({ mutationFn: (token: string) => acceptInvite(token), onSuccess: refresh });
}
