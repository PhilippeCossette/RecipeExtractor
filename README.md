# RecipeExtractor

A recipe app with a hand-drawn look. Paste a link to a recipe (a website, TikTok, Instagram reel or YouTube Short), snap a photo of a cookbook page, or search the web, and get a clean recipe back: title, ingredients, steps, times and servings. Recipes are saved to your account, sorted into lists you can share, and turned into a shopping list.

**Live:** https://recipe-extractor-blue-beta.vercel.app — press **Try the demo** on the sign-in page to look around without signing up.

## Features

- **Any link becomes a recipe.** Websites, TikTok, Instagram and YouTube, with live progress while it works. Saving the same post twice opens the one you already have.
- **Scan a photo.** Take pictures of a cookbook page or a handwritten card (up to 4, any order) and Claude reads them into one recipe you can check before saving.
- **Search recipes on the web.** Type a dish or ingredients, pick diets (gluten-free, vegan...), and get recipe pages found by Claude's web search. Save one in a tap.
- **Write or fix recipes yourself.** Edit any field, and add, replace or remove the photo.
- **Lists.** Sort recipes into lists ("Weeknight dinners"), and share a list by link with people who can view it or add to it.
- **Shopping cart.** Put recipes in the cart and get one shopping list, with the same ingredients added up ("scallions" and "green onions" count as one). Share the cart with your household, and keep an "Always in the fridge" list that's left off.
- **Sites that block apps.** When a site refuses our download (403, bot checks), Claude reads the page with its web fetch tool instead.
- **Try the demo.** Each visitor gets their own throwaway account filled with recipes, deleted after a day.
- **Spending caps.** Every request records what it cost; each account has a daily number of AI reads, and admins see the costs on an `/admin` page.
- **Works everywhere.** Built for phones first and checked on desktop, with accessible contrast, headings and labels, plain-language errors and small confirmations after each action.

| Folder | What it is | Stack |
|---|---|---|
| [`backend/`](backend/README.md) | REST API that extracts, saves, lists and shops for recipes | Node 22, Express 5, Drizzle + Neon Postgres, Better Auth, zod, Claude, OpenAI speech-to-text |
| [`frontend/`](frontend/README.md) | Web app | TanStack Start / Router / Query / Form, React 19, Tailwind 4, shadcn/ui, Motion |

Each folder has its own README with the details.

## How a link becomes a recipe

1. The frontend sends the link to `POST /recipe/stream`.
2. The API checks the link is safe (public http(s) only), then picks an extractor from its host.
3. It tries the cheapest method first and stops as soon as one works:
   - **Websites:** schema.org JSON-LD, then microdata, then an "Ingredients" heading. If the site blocks the download, Claude reads the page with web fetch.
   - **TikTok / Instagram / YouTube:** caption rules, then Claude on the caption, then Claude on what's said in the video (the platform's subtitles, or speech-to-text).
4. Each step is streamed back, so the app shows live progress. The recipe is then saved (once per post or page) and opened.

Photos (`POST /recipes/scan`) and web search (`POST /recipes/web-search`) go straight to Claude. Nothing is saved until you press Save.

## Costs and the demo

Only the AI steps cost money; a website's built-in recipe data is free. To keep a public link safe:

- The paid routes need sign-in, and each account gets **30 paid AI reads a day** (2 at a time). Free reads don't count. Admins have no cap.
- **Try the demo** (`POST /demo`) makes a new account per visitor, with **3 AI reads**, and **40 a day across all demos**. Demo accounts and everything in them are deleted after 24 hours.
- Set `DEMO_TEMPLATE_EMAIL` to your own account's email and every demo starts with a copy of its recipes, photos, lists and cart. Without it, demos get a few built-in sample recipes.
- All the numbers can be changed in `backend/.env` (see `.env.example`). Set a monthly spend limit in the Anthropic Console too.

## Getting started

Requires Node 22+. Run the API and the app in two terminals.

```bash
# 1. API (http://localhost:3000)
cd backend
npm install
cp .env.example .env        # add DATABASE_URL, BETTER_AUTH_SECRET and any API keys
npm run db:migrate          # create the tables (once)
npm run dev

# 2. App (http://localhost:3001)
cd frontend
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:3000
npm run dev
```

Open http://localhost:3001, create an account, then paste a link.

### Keys

| Variable (`backend/.env`) | Needed for |
|---|---|
| `DATABASE_URL`, `BETTER_AUTH_SECRET` | Accounts, saved recipes, lists ([Neon](https://neon.tech)) |
| `ANTHROPIC_API_KEY` | AI extraction from captions, transcripts, photos and blocked pages; web search; grouping cart ingredients |
| `OPENAI_API_KEY` | Speech-to-text when a video has no subtitles |
| `SCRAPECREATORS_API_KEY` | TikTok, Instagram and YouTube links |

Website recipes work without any API key. Optional: `DEMO_TEMPLATE_EMAIL`, `AI_DAILY_LIMIT` and the other caps above. See [`backend/README.md`](backend/README.md#ai-setup) for every option.

## Scripts

| Where | Command | |
|---|---|---|
| backend | `npm run dev` | API with auto-restart |
| backend | `npm test` | Test suite (`node:test`) |
| backend | `npm run db:generate` / `db:migrate` | New migration after a schema change / apply migrations |
| backend | `npm run admin:grant -- you@example.com` | Give a user access to the `/admin` cost page |
| backend | `npm run extract -- <url>` | Extract a recipe from the command line |
| frontend | `npm run dev` | App with hot reload |
| frontend | `npm run typecheck` | TypeScript check |
| frontend | `npm run build` | Production build |
