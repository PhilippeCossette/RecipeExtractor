# Recipe Frontend

The web app for [RecipeExtractor](../README.md): sign in (or try the demo), add recipes from a link, a photo, a web search or by hand, sort them into shared lists, and shop for them with one shopping list. It talks to the API in [`../backend`](../backend/README.md).

**Stack:** TanStack Start (Router, Query, Form), React 19, Tailwind 4, shadcn/ui, Motion, zod, Better Auth client. Hand-drawn icons come from [sketchicon](https://sketchicon.com) (Hugeicons set).

```bash
npm install
cp .env.example .env   # VITE_API_URL=http://localhost:3000
npm run dev            # http://localhost:3001
npm run typecheck
npm run build
```

The API must be running too (`npm run dev` in `../backend`, port 3000) with its database set up. Sign-in uses the API's session cookie, so this app must run on an origin listed in the API's `APP_ORIGINS` (default `http://localhost:3001`).

## Pages

| URL | |
|---|---|
| `/` | Goes to `/home` |
| `/auth` | Sign in or sign up, and **Try the demo** (a throwaway account, then `/recipes`) |
| `/home` | Paste a link or share text; a popup shows each step live, then the saved recipe opens |
| `/recipes` | Your saved recipes: search, filter by source and time, sort, select several to delete |
| `/recipes/:recipeId` | One recipe: ingredients and steps to tick off, add to lists or the cart, edit, delete |
| `/recipes/:recipeId/edit` | Fix any field and add, replace or remove the photo |
| `/recipes/new` | Write a recipe yourself |
| `/recipes/scan` | Check a recipe read from your photos before saving it |
| `/find` | Search the web for recipes by keywords and diets, then save one |
| `/lists` | Your lists as a stack of cards ("All recipes" pinned on top); a card grows into a full page |
| `/lists/:listId` | One list: edit, share by link, manage members, remove recipes, delete |
| `/invite/:token` | Join a shared list from its link |
| `/cart` | The household's cart and shopping list, "Always in the fridge", and household sharing |
| `/join/:token` | Join a household (and its cart) from its link |
| `/profile` | Your name, email, password, sign out |
| `/admin?days=30` | API costs by service, route, user and day (admins only) |

Every page except `/auth` needs a signed-in user (`routes/_authed.tsx` sends others to `/auth`, and back after signing in). Demo accounts see a notice on `/home` and `/recipes` with a way to make a real account.

The bottom nav (`AppNav`) has a "+" button with four ways to add a recipe:

- **Paste a link** opens `PasteLinkDrawer`, which shows each step live.
- **Scan a photo** opens `ScanPhotoDrawer`: take photos (the camera opens on phones) or upload up to 4, then the AI reads them.
- **Search recipes** goes to `/find`.
- **Write it myself** goes to `/recipes/new`.

### Feedback

- **Errors** are in plain words. `api/apiFetch.ts` turns network failures and HTTP statuses into messages ("Can't reach the server...", "The server is waking up...") and shows the API's own message when it sends one.
- **Confirmations** are small toasts (Sonner, `components/ui/sonner.tsx`) after saving, editing, adding to the cart or a list, uploading a photo and deleting.

## Forms

Every form uses TanStack Form through `useAppForm` (`src/hooks/useAppForm.ts`) with a zod schema from `src/validators/`:

```tsx
const form = useAppForm({
  defaultValues: { email: "" },
  validators: { onSubmit: MySchema },          // errors show under each field
  onSubmit: async ({ value }) => { ... },
});

<form.AppField name="email">{(field) => <field.TextField label="Email" type="email" />}</form.AppField>
<form.AppForm>
  <form.FormError />                           {/* form-level errors, e.g. from the API */}
  <form.SubmitButton label="Save" />
</form.AppForm>
```

For an API error, return a string from an `onSubmitAsync` validator (see `SignInForm.tsx`); it shows in `<form.FormError />`.

## Styling

The "doodle" theme (ink outlines, hard shadows, pastel colors like `bg-doodle-pink`) lives in `src/styles.css`, with a cheat sheet of the classes at the top. The shadcn components in `src/components/ui/` are restyled to match. Add more with `npx shadcn@latest add <name>`.

## Structure

```
src/
  router.tsx               getRouter(): router + QueryClient
  styles.css               Tailwind + the doodle theme
  routes/                  file-based routes (see Pages); _authed/ holds the signed-in pages
  components/
    ui/                    shadcn components (button, card, dialog, drawer, select, table...)
    form/                  TanStack Form fields: TextField, SelectField, SubmitButton, FormError
    auth/                  AuthForm, SignInForm, SignUpForm, TryDemoButton
    lists/                 ListForm (create / edit), AddToListDialog, ListMenu, ShareListSheet
    cart/                  AddToCartButton, FridgeSheet, HouseholdSheet
    admin/                 PeriodForm, CostTable
    AppNav.tsx             bottom nav with the "+" button
    AddRecipeButton.tsx    the "+" and its menu
    PasteLinkDrawer.tsx    paste a link, watch the steps, open the recipe
    ScanPhotoDrawer.tsx    take or upload photos of a recipe
    RecipeEditor.tsx       the edit / new / scan form, with the photo picker
    RecipeCard.tsx         a recipe in the grid (select mode for bulk delete)
    DemoNotice.tsx         "You're trying the demo" box
    CardStack.tsx          stacked cards that grow into a full page (lists page)
    Backdrop.tsx           dark blurred layer behind menus
    RecipeForm.tsx, ExtractRecipeDialog.tsx   link form + progress popup (home page)
    RecipeResult.tsx       a recipe: title, image, ingredients, steps
  api/                     fetch functions: apiFetch (errors in plain words), streamRecipe (reads the API's status lines),
                           savedRecipes, recipeSearch, lists, cart, updates, adminCosts
  hooks/                   useAppForm, useExtractRecipe, useSavedRecipes, useLists, useCart, useUpdates, useAdminCosts
  lib/                     authClient (Better Auth), sessionQuery (cached session for route guards), demo (Try the demo)
  validators/              zod schemas for the forms
  types/                   API response shapes
  utils/                   one small function per file
```
