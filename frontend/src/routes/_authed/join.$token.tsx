import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { SketchIcon } from "sketchicon";
import { Home09Icon } from "@sketchicon/hugeicons";
import { PersonAvatar } from "@/components/lists/PersonAvatar";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { householdInviteQuery, useAcceptHouseholdInvite, useHouseholdInvite } from "@/hooks/useCart";

export const Route = createFileRoute("/_authed/join/$token")({
  // Load the invite before the page shows (.catch: a bad link still opens the page, which says so)
  loader: ({ context: { queryClient }, params }) =>
    queryClient.ensureQueryData(householdInviteQuery(params.token)).catch(() => undefined),
  component: JoinHouseholdPage,
});

/**
 * What a household's invite link opens: "Join The Smiths" with who's in it. Joining shares their cart.
 * Signed-out visitors sign in first and come back here.
 */
function JoinHouseholdPage() {
  return (
    <div className="flex flex-col gap-6">
      <TopBar title="Join household" backTo="/cart" />
      <JoinBody />
    </div>
  );
}

function JoinBody() {
  const { token } = Route.useParams();
  const navigate = useNavigate();
  const invite = useHouseholdInvite(token);
  const accept = useAcceptHouseholdInvite();
  const data = invite.data;
  const toCart = () => navigate({ to: "/cart" });

  if (invite.isError) {
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center gap-4 pt-6 text-center">
        <h2 className="text-2xl">This link doesn't work</h2>
        <p className="text-sm font-semibold text-ink/70">{invite.error.message}</p>
        <Button asChild variant="outline">
          <Link to="/cart">Go to my cart</Link>
        </Button>
      </div>
    );
  }
  if (!data) return <p className="pt-10 text-center text-sm font-semibold text-ink/60">Opening the invite...</p>;

  const owner = data.people[0]?.name ?? "Someone";

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-6 text-center">
      <p className="text-sm font-semibold text-ink/70">
        {data.joined ? "You're in this household" : `${owner} invited you to their household`}
      </p>

      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.9, rotate: -4 }}
        animate={{ opacity: 1, y: 0, scale: 1, rotate: -2 }}
        transition={{ type: "spring", visualDuration: 0.4, bounce: 0.4 }}
        className="flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-ink bg-doodle-lemon p-6 text-ink shadow-doodle-lg"
      >
        <span className="grid size-16 place-items-center rounded-full border-2 border-ink bg-paper shadow-doodle-sm">
          <SketchIcon icon={Home09Icon} size={30} roughness={3} aria-hidden />
        </span>
        <h2 className="text-3xl">{data.household.name}</h2>
        <span className="flex items-center">
          {data.people.slice(0, 5).map((p) => (
            <PersonAvatar key={p.id} person={p} className="-ml-2 size-9 first:ml-0" />
          ))}
        </span>
        <span className="text-xs font-bold text-ink/70">{data.people.map((p) => p.name).join(", ")}</span>
      </motion.div>

      {data.joined ? (
        <Button size="xl" block onClick={toCart}>
          Open the cart
        </Button>
      ) : (
        <>
          <Button size="xl" block disabled={accept.isPending} onClick={() => accept.mutate(token, { onSuccess: toCart })}>
            {accept.isPending ? "Joining..." : "Join household"}
          </Button>
          <p className="text-xs font-semibold text-ink/60">
            You'll share one grocery cart: what anyone adds or ticks, everyone sees.
          </p>
        </>
      )}
      {accept.isError ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {accept.error.message}
        </p>
      ) : null}
    </div>
  );
}
