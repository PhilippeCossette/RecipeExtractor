import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { AuthForm } from "@/components/auth/AuthForm";
import { clearSession, getSession } from "@/lib/sessionQuery";

/** Only pages of this app ("/invite/abc"), never another site ("//evil.com", "https://..."). */
const safeRedirect = (value: string | undefined) =>
  value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/auth") ? value : undefined;

const SearchSchema = z.object({
  // Where to go after signing in (set when a signed-in page was opened while signed out)
  redirect: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/auth")({
  ssr: false, // the session cookie is checked in the browser
  validateSearch: SearchSchema,
  beforeLoad: async ({ context, search }) => {
    // already signed in
    if (await getSession(context.queryClient)) throw redirect({ href: safeRedirect(search.redirect) ?? "/home" });
  },
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { queryClient } = Route.useRouteContext();
  const { redirect: next } = Route.useSearch();

  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <AuthForm
        onSuccess={() => {
          clearSession(queryClient);
          const target = safeRedirect(next);
          if (target) navigate({ href: target });
          else navigate({ to: "/home" });
        }}
      />
    </main>
  );
}
