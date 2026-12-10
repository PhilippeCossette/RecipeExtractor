import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  acceptHouseholdInvite,
  addFridgeItem,
  removeFridgeItem,
  addRecipeToCart,
  clearCart,
  createHouseholdInvite,
  getCart,
  getHouseholdInvite,
  removeHouseholdMember,
  removeRecipeFromCart,
  renameHousehold,
  revokeHouseholdInvite,
  setCartItemChecked,
} from "@/api/cart";
import type { Cart } from "@/types/cart";

export const CART_KEY = ["cart"] as const;

/** The household's cart: recipes, shopping list and people. Also used by route loaders. */
export const cartQuery = () => queryOptions({ queryKey: CART_KEY, queryFn: getCart });

export function useCart() {
  return useQuery(cartQuery());
}

/** Whether a recipe is in the cart (false while the cart is loading). */
export function useInCart(recipeId: string) {
  const cart = useCart();
  return cart.data?.recipes.some((r) => r.id === recipeId) ?? false;
}

function useRefreshCart() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: CART_KEY });
}

/** Put a recipe in the cart, or take it out. */
export function useSetRecipeInCart() {
  const refresh = useRefreshCart();
  return useMutation({
    mutationFn: ({ recipeId, inCart }: { recipeId: string; inCart: boolean }) =>
      inCart ? addRecipeToCart(recipeId) : removeRecipeFromCart(recipeId),
    onSettled: refresh,
  });
}

/** Tick or untick a shopping-list item. The tick shows straight away; it goes back if saving fails. */
export function useCheckCartItem() {
  const queryClient = useQueryClient();
  const setChecked = (key: string, checked: boolean) =>
    queryClient.setQueryData<Cart>(CART_KEY, (cart) =>
      cart ? { ...cart, items: cart.items.map((i) => (i.key === key ? { ...i, checked } : i)) } : cart,
    );
  return useMutation({
    mutationFn: ({ key, checked }: { key: string; checked: boolean }) => setCartItemChecked(key, checked),
    onMutate: async ({ key, checked }) => {
      await queryClient.cancelQueries({ queryKey: CART_KEY });
      setChecked(key, checked);
    },
    onError: (_, { key, checked }) => setChecked(key, !checked),
  });
}

/** Empty the cart. */
export function useClearCart() {
  const refresh = useRefreshCart();
  return useMutation({ mutationFn: clearCart, onSuccess: refresh });
}

/** Add something to "Always in the fridge". The cart refreshes so matching items move off the list. */
export function useAddFridgeItem() {
  const refresh = useRefreshCart();
  return useMutation({ mutationFn: (name: string) => addFridgeItem(name), onSuccess: refresh });
}

/** Take something off "Always in the fridge" (by its key). */
export function useRemoveFridgeItem() {
  const refresh = useRefreshCart();
  return useMutation({ mutationFn: (key: string) => removeFridgeItem(key), onSettled: refresh });
}

export function useRenameHousehold() {
  const refresh = useRefreshCart();
  return useMutation({ mutationFn: (name: string) => renameHousehold(name), onSuccess: refresh });
}

/** The household's invite link token: made on first use, then the same one until it's turned off. */
export function useCreateHouseholdInvite() {
  const refresh = useRefreshCart();
  return useMutation({ mutationFn: createHouseholdInvite, onSuccess: refresh });
}

export function useRevokeHouseholdInvite() {
  const refresh = useRefreshCart();
  return useMutation({ mutationFn: revokeHouseholdInvite, onSuccess: refresh });
}

/** Remove someone (owner), or leave (your own id). Recipes you could only see through the cart go too. */
export function useRemoveHouseholdMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => removeHouseholdMember(userId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CART_KEY }),
  });
}

/** What a household invite link opens, before joining. */
export const householdInviteQuery = (token: string) =>
  queryOptions({ queryKey: ["household-invite", token], queryFn: () => getHouseholdInvite(token), retry: false });

export function useHouseholdInvite(token: string) {
  return useQuery(householdInviteQuery(token));
}

/** Join a household through its invite link: its cart becomes yours. */
export function useAcceptHouseholdInvite() {
  const refresh = useRefreshCart();
  return useMutation({ mutationFn: (token: string) => acceptHouseholdInvite(token), onSuccess: refresh });
}
