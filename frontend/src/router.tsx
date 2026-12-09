import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  // A fresh QueryClient per request, as the TanStack docs recommend for SSR.
  // staleTime: data stays fresh for 30 s, so going back to a page shows it as it was instead of
  // reloading everything (changes still refresh it right away: the mutations invalidate their queries).
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Start loading a page's data when a link is hovered or touched, so it's often ready by the tap.
    defaultPreload: "intent",
    // Leave caching to React Query (the loaders read from it).
    defaultPreloadStaleTime: 0,
  });

  // Wraps the app in a QueryClientProvider.
  setupRouterSsrQueryIntegration({ router, queryClient });

  return router;
}
