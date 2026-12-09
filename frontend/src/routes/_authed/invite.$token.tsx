import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { TopBar } from "@/components/TopBar";
import { motion } from "motion/react";
import { SketchIcon } from "sketchicon";
import { LeftToRightListBulletIcon } from "@sketchicon/hugeicons";
import { cn } from "cn";
import { listColorClass } from "@/components/lists/listColors";
import { PersonAvatar } from "@/components/lists/PersonAvatar";
import { Button } from "@/components/ui/button";
import { inviteQuery, useAcceptInvite, useInvite } from "@/hooks/useLists";
import { recipesLabel } from "@/utils";

export const Route = createFileRoute("/_authed/invite/$token")({
  // Load the invite before the page shows (.catch: a bad link still opens the page, which says so)
  loader: ({ context: { queryClient }, params }) =>
    queryClient.ensureQueryData(inviteQuery(params.token)).catch(() => undefined),
  component: InvitePage,
});

/**
 * What a list's invite link opens: the list as a card ("Mia invited you to Family"), and Join.
 * Signed-out visitors sign in first and come back here. Already in it: a button to open it.
 */
/** The top bar spans the page; the invite itself sits in a narrow column under it. */
function InvitePage() {
  return (
    <div className="flex flex-col gap-6">
      <TopBar title="Invite" backTo="/lists" />
      <InviteBody />
    </div>
  );
}

function InviteBody() {
  const { token } = Route.useParams();
  const navigate = useNavigate();
  const invite = useInvite(token);
  const accept = useAcceptInvite();
  const data = invite.data;

  const open = (listId: string) => navigate({ to: "/lists/$listId", params: { listId } });

  if (invite.isError) {
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center gap-4 pt-6 text-center">
        <h2 className="text-2xl">This link doesn't work</h2>
        <p className="text-sm font-semibold text-ink/70">{invite.error.message}</p>
        <Button asChild variant="outline">
          <Link to="/lists">Go to my lists</Link>
        </Button>
      </div>
    );
  }
  if (!data)
    return (
      <div className="mx-auto flex max-w-sm flex-col pt-10">
        <p className="text-center text-sm font-semibold text-ink/60">Opening the invite...</p>
      </div>
    );

  const joined = data.role !== null;

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-6 text-center">
      <p className="flex items-center gap-2 text-sm font-semibold text-ink/70">
        <PersonAvatar
          person={{
            id: data.owner.name,
            name: data.owner.name,
            image: data.owner.image,
          }}
          className="size-7 text-xs"
        />
        {data.role === "owner" ? "Your list" : `${data.owner.name} invited you to a list`}
      </p>

      {/* The list as a sticker card, popping in */}
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.9, rotate: -4 }}
        animate={{ opacity: 1, y: 0, scale: 1, rotate: -2 }}
        transition={{ type: "spring", visualDuration: 0.4, bounce: 0.4 }}
        className={cn(
          "flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-ink p-6 text-ink shadow-doodle-lg",
          listColorClass(data.list.color, 0),
        )}
      >
        <span className="grid size-16 place-items-center rounded-full border-2 border-ink bg-paper shadow-doodle-sm">
          <SketchIcon icon={LeftToRightListBulletIcon} size={30} roughness={3} aria-hidden />
        </span>
        <h2 className="text-3xl">{data.list.name}</h2>
        {data.list.description ? <p className="text-sm text-ink/80">{data.list.description}</p> : null}
        <span className="rounded-full border-2 border-ink bg-paper px-3 py-1 text-xs font-bold">
          {recipesLabel(data.list.recipeCount)}
        </span>
      </motion.div>

      {joined ? (
        <Button size="xl" block onClick={() => open(data.list.id)}>
          Open the list
        </Button>
      ) : (
        <>
          <Button
            size="xl"
            block
            disabled={accept.isPending}
            onClick={() => accept.mutate(token, { onSuccess: ({ listId }) => open(listId) })}
          >
            {accept.isPending ? "Joining..." : "Join list"}
          </Button>
          <p className="text-xs font-semibold text-ink/60">
            You'll see its recipes. {data.owner.name} can let you add your own.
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
