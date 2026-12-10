import { useState } from "react";
import { SketchIcon } from "sketchicon";
import { SparklesIcon } from "@sketchicon/hugeicons";
import { Button } from "@/components/ui/button";
import { startDemo } from "@/lib/demo";

/** Under the sign-in card: look around without signing up, in a sample account of your own. */
export function TryDemoButton({ onSuccess }: { onSuccess: () => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function tryDemo() {
    setPending(true);
    setError(null);
    try {
      await startDemo();
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start the demo. Try again.");
      setPending(false);
    }
  }

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-2 text-center">
      <div aria-hidden className="flex w-full items-center gap-3 text-sm font-semibold text-ink/65">
        <span className="h-0.5 flex-1 bg-ink/15" />
        or
        <span className="h-0.5 flex-1 bg-ink/15" />
      </div>
      <Button type="button" variant="soft" size="lg" className="w-full" onClick={tryDemo} disabled={pending}>
        <SketchIcon icon={SparklesIcon} size={22} roughness={3} aria-hidden />
        {pending ? "Setting up your demo..." : "Try the demo"}
      </Button>
      <p className="text-sm text-ink/70">No sign-up. A sample account just for you, deleted after a day.</p>
      {error ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
