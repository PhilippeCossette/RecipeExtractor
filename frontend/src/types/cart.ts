/** Someone in a household. */
export type HouseholdPerson = {
  id: string;
  name: string;
  image: string | null;
  role: "owner" | "member";
};

/** The people who share a cart (a family living together). Everyone has one. */
export type Household = {
  id: string;
  name: string;
  /** The invite link's token, or null when there's no working link. */
  inviteToken: string | null;
  people: HouseholdPerson[];
  /** The signed-in user's role. */
  role: "owner" | "member";
};

/** A recipe in the cart. */
export type CartRecipe = {
  id: string;
  title: string;
  image: string | null;
  siteName: string | null;
  addedAt: string;
  /** Who put it in (null if they deleted their account). */
  addedBy: string | null;
  /** Someone else put it in since you last opened the cart. */
  isNew: boolean;
};

/** One amount, in the parser's unit names ("tablespoon", "gram"...). No unit = a count ("2 eggs"). */
export type CartAmount = { quantity: number; unit: string | null };

/** Where an ingredient is used: "1 tbsp" in Focaccia. */
export type CartUse = {
  recipeId: string;
  recipeTitle: string;
  raw: string;
  quantity: number | null;
  quantityMax: number | null;
  unit: string | null;
  notes: string | null;
};

/** One shopping-list line: the same ingredient from every recipe, added up. */
export type CartItem = {
  /** What the server matched on (e.g. "olive oil"); also what ticking uses. */
  key: string;
  /** As the recipes write it. */
  name: string;
  /** Added-up amounts, one per kind of unit ("3 tbsp", "200 g"). Empty when no recipe gives an amount. */
  totals: CartAmount[];
  uses: CartUse[];
  checked: boolean;
  /** On the household's "Always in the fridge" list: no need to buy it. */
  inFridge: boolean;
};

/** Something on the household's "Always in the fridge" list. `key`: what removing it uses. */
export type FridgeItem = { key: string; name: string };

/** GET /cart */
export type Cart = {
  household: Household;
  recipes: CartRecipe[];
  items: CartItem[];
  fridge: FridgeItem[];
};

/** GET /household-invites/:token */
export type HouseholdInvite = {
  household: { id: string; name: string };
  people: { id: string; name: string; image: string | null }[];
  joined: boolean;
};
