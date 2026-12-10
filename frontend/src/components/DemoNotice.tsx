import { Button } from "@/components/ui/button";
import { useSignOut } from "@/hooks/useSignOut";

/** Shown to "Try the demo" accounts: what they're in, and the way out to a real account. */
export function DemoNotice() {
  const { signOut, signingOut } = useSignOut();

  return (
    <aside
      aria-label="Demo account"
      className="flex flex-col gap-3 rounded-2xl border-2 border-ink bg-doodle-sky p-4 shadow-[0_3px_0_var(--color-ink)] sm:flex-row sm:items-center"
    >
      <p className="flex-1 text-sm">
        <strong className="font-bold">You're trying the demo.</strong> Look around and change anything. This account
        and its recipes are deleted after a day, and the AI can read a few recipes for you.
      </p>
      <Button type="button" variant="outline" className="shrink-0" onClick={() => signOut()} disabled={signingOut}>
        {signingOut ? "Signing out..." : "Make my own account"}
      </Button>
    </aside>
  );
}
