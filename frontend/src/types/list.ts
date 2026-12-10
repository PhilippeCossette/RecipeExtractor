/** What the user is to a list: its owner, or a member who can add and remove recipes (editor) or only look (viewer). */
export type ListRole = "owner" | "editor" | "viewer";

/** A row in GET /lists: the user's own lists and the lists shared with them. */
export type RecipeList = {
  id: string;
  name: string;
  description: string | null;
  visibility: "private" | string; // only "private" today; sharing will add more
  /** A doodle pastel key ("pink", "sky"...), or null to use the colour for its position. */
  color: string | null;
  createdAt: string;
  updatedAt: string;
  recipeCount: number;
  coverImage: string | null;
  /** The newest few recipe photos (newest first): the app falls back to the next one when a photo doesn't load. */
  coverImages: string[];
  role: ListRole;
  ownerName: string;
  /** How many people it's shared with (not counting the owner). */
  memberCount: number;
  /** Recipes someone else added since you last opened it. */
  newCount: number;
};

/** Someone in a list: the owner, or a member who joined through the invite link. No emails. */
export type ListPerson = {
  id: string;
  name: string;
  image: string | null;
  role: ListRole;
  joinedAt: string;
};

/** GET /lists/:id */
export type RecipeListDetail = Omit<
  RecipeList,
  "recipeCount" | "coverImage" | "coverImages" | "role" | "ownerName" | "memberCount" | "newCount"
> & {
  ownerId: string;
  recipes: {
    id: string;
    title: string;
    sourceUrl: string | null;
    siteName: string | null;
    image: string | null;
    yield: string | null;
    ingredientsCount: number;
    timesMinutes: { prep: number | null; cook: number | null; total: number | null };
    createdAt: string;
    addedAt: string;
    /** Who put it in the list (null if they deleted their account). */
    addedBy: string | null;
    /** Someone else added it since you last opened the list. */
    isNew: boolean;
  }[];
  /** The owner first, then members in the order they joined. */
  people: ListPerson[];
  /** The invite link token (owner only; null when there's no working link). */
  inviteToken?: string | null;
  /** edit: add/remove recipes. manage: rename, delete, invite link, members (owner only). */
  permissions: { view: boolean; edit: boolean; manage: boolean; isOwner: boolean; role: ListRole };
};

/** GET /invites/:token: what an invite link opens, before joining. */
export type ListInvite = {
  list: { id: string; name: string; description: string | null; color: string | null; recipeCount: number };
  owner: { name: string; image: string | null };
  /** The user's role in it already, or null if they haven't joined. */
  role: ListRole | null;
};

/** A list a recipe is in (GET /recipes/:id -> recipe.lists). */
export type ListRef = { id: string; name: string };
