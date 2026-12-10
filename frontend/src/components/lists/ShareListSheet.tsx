import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion, type Variants } from "motion/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { SketchIcon } from "sketchicon";
import { Cancel01Icon, Link04Icon, Share08Icon, Tick02Icon } from "@sketchicon/hugeicons";
import { cn } from "cn";
import { inviteUrl, removeMember } from "@/api/lists";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import { LISTS_KEY, useCreateInvite, useRemoveMember, useRevokeInvite, useSetMemberRole } from "@/hooks/useLists";
import type { ListPerson, RecipeListDetail } from "@/types/list";
import { PersonAvatar } from "./PersonAvatar";

/** How hand-drawn the icons look: 0 = clean, 1.5 = default, ~3 = very wobbly. */
const ICON_ROUGHNESS = 3;

/** Rows slide in one after the other when the sheet opens, like the save sheet. */
const listVariants: Variants = { open: { transition: { staggerChildren: 0.03, delayChildren: 0.08 } }, closed: {} };
const rowVariants: Variants = {
  open: { opacity: 1, y: 0, transition: { type: "spring", visualDuration: 0.25, bounce: 0.2 } },
  closed: { opacity: 0, y: 8 },
};

const peopleLabel = (n: number) => (n === 1 ? "1 person" : `${n} people`);

/**
 * The list's sharing sheet (opened from the list page's menu).
 * Owner: the invite link (make, copy, share, turn off) and the people, each "Can view" or "Can edit", removable.
 * Members: who's in the list, and "Leave list".
 */
export function ShareListSheet({
  list,
  currentUserId,
  open,
  onOpenChange: setOpen,
}: {
  list: RecipeListDetail;
  currentUserId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const members = list.people.length - 1; // not counting the owner
  const manage = list.permissions.manage;

  return (
    <Drawer open={open} onOpenChange={setOpen}>

      <DrawerContent className="bg-background text-ink">
        <div className="flex min-h-0 w-full flex-1 flex-col gap-4 overflow-y-auto overscroll-contain *:shrink-0 px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6">
          <div className="flex items-end gap-3">
            <div className="min-w-0 flex-1">
              <DrawerTitle className="font-heading text-xl leading-tight font-semibold text-ink">
                {manage ? "Share list" : list.name}
              </DrawerTitle>
              <DrawerDescription className="text-xs font-semibold text-ink/70">
                {members > 0 ? `Shared with ${peopleLabel(members)}` : "Only you for now"}
              </DrawerDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Done
            </Button>
          </div>

          {manage ? <InviteLink list={list} /> : null}

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-bold text-ink/70">People</h3>
            <motion.ul
              variants={listVariants}
              initial="closed"
              animate="open"
              className="overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-doodle"
            >
              {list.people.map((person) => (
                <PersonRow
                  key={person.id}
                  listId={list.id}
                  person={person}
                  isYou={person.id === currentUserId}
                  manage={manage}
                />
              ))}
            </motion.ul>
          </section>

          {!manage ? <LeaveList listId={list.id} currentUserId={currentUserId} /> : null}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

/** The owner's invite link: make it, copy it, share it, or turn it off. */
function InviteLink({ list }: { list: RecipeListDetail }) {
  const create = useCreateInvite(list.id);
  const revoke = useRevokeInvite(list.id);
  const [copied, setCopied] = useState(false);
  const token = list.inviteToken ?? null;
  const url = token ? inviteUrl(token) : null;
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  // "Copied" goes back to "Copy" after a moment
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      navigator.vibrate?.(8);
      setCopied(true);
    } catch {
      // Clipboard refused: the link is on screen, so it can still be selected by hand
    }
  };

  const share = async () => {
    if (!url) return;
    try {
      await navigator.share({ title: list.name, text: `Join my "${list.name}" recipe list`, url });
    } catch {
      // Closed the share sheet: nothing to do
    }
  };

  const error = create.error ?? revoke.error;

  return (
    <section className="flex flex-col gap-3 rounded-2xl border-2 border-ink bg-doodle-sky p-4 shadow-doodle">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper">
          <SketchIcon icon={Link04Icon} size={20} roughness={ICON_ROUGHNESS} aria-hidden />
        </span>
        <div className="min-w-0">
          <h3 className="font-heading text-base leading-tight font-semibold">Invite link</h3>
          <p className="text-xs font-semibold text-ink/70">
            Anyone with the link can join and see the list. You choose who can edit.
          </p>
        </div>
      </div>

      {url ? (
        <>
          {/* Selectable, in case copying isn't allowed */}
          <p className="truncate rounded-xl border-2 border-ink bg-paper px-3 py-2 font-mono text-xs select-all">{url}</p>
          <div className="flex gap-2">
            <Button variant="paper" className="flex-1" onClick={copy}>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={copied ? "copied" : "copy"}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ type: "spring", visualDuration: 0.2, bounce: 0.4 }}
                  className="inline-flex items-center gap-1.5"
                >
                  {copied ? <SketchIcon icon={Tick02Icon} size={16} roughness={2} aria-hidden /> : null}
                  {copied ? "Copied" : "Copy link"}
                </motion.span>
              </AnimatePresence>
            </Button>
            {canShare ? (
              <Button className="flex-1" onClick={share}>
                <SketchIcon icon={Share08Icon} size={16} roughness={ICON_ROUGHNESS} aria-hidden />
                Share
              </Button>
            ) : null}
          </div>
          <button
            type="button"
            disabled={revoke.isPending}
            onClick={() => revoke.mutate()}
            className="self-start text-xs font-bold text-ink/70 underline-offset-2 hover:text-destructive hover:underline disabled:opacity-50"
          >
            {revoke.isPending ? "Turning off..." : "Turn off link (people who joined stay)"}
          </button>
        </>
      ) : (
        <Button disabled={create.isPending} onClick={() => create.mutate()}>
          {create.isPending ? "Making link..." : "Create invite link"}
        </Button>
      )}

      {error ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error.message}
        </p>
      ) : null}
    </section>
  );
}

/** One person: avatar, name, and their role (a View / Edit switch and remove for the owner). */
function PersonRow({
  listId,
  person,
  isYou,
  manage,
}: {
  listId: string;
  person: ListPerson;
  isYou: boolean;
  manage: boolean;
}) {
  const setRole = useSetMemberRole(listId);
  const remove = useRemoveMember(listId);
  const isOwner = person.role === "owner";
  // The switch moves straight away; the server catches up
  const [role, setLocalRole] = useState(person.role);
  useEffect(() => setLocalRole(person.role), [person.role]);

  const changeRole = (next: "viewer" | "editor") => {
    if (next === role) return;
    navigator.vibrate?.(8);
    setLocalRole(next);
    setRole.mutate({ userId: person.id, role: next }, { onError: () => setLocalRole(person.role) });
  };

  return (
    <motion.li
      variants={rowVariants}
      className="flex min-h-14 items-center gap-3 border-b-2 border-dashed border-ink/15 px-3 py-2 last:border-b-0"
    >
      <PersonAvatar person={person} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">
          {person.name}
          {isYou ? <span className="font-semibold text-ink/65"> (you)</span> : null}
        </span>
        <span className="block text-xs font-semibold text-ink/65">
          {isOwner ? "Owner" : role === "editor" ? "Can add and remove recipes" : "Can view"}
        </span>
      </span>

      {manage && !isOwner ? (
        <>
          <RoleSwitch role={role === "editor" ? "editor" : "viewer"} onChange={changeRole} name={person.name} />
          <button
            type="button"
            aria-label={`Remove ${person.name}`}
            disabled={remove.isPending}
            onClick={() => remove.mutate(person.id)}
            className="grid size-8 shrink-0 place-items-center rounded-full text-ink/65 outline-none transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50"
          >
            <SketchIcon icon={Cancel01Icon} size={16} roughness={2} aria-hidden />
          </button>
        </>
      ) : isOwner ? (
        <span className="rounded-full border-2 border-ink bg-doodle-lemon px-2 py-0.5 text-[11px] font-bold">Owner</span>
      ) : null}
    </motion.li>
  );
}

/** "View" / "Edit" pill switch: a white pill slides under the chosen side. */
function RoleSwitch({
  role,
  onChange,
  name,
}: {
  role: "viewer" | "editor";
  onChange: (role: "viewer" | "editor") => void;
  name: string;
}) {
  const options = [
    { value: "viewer", label: "View" },
    { value: "editor", label: "Edit" },
  ] as const;
  return (
    <div role="radiogroup" aria-label={`What ${name} can do`} className="flex shrink-0 rounded-full border-2 border-ink bg-muted p-0.5">
      {options.map(({ value, label }) => {
        const active = role === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(value)}
            className="relative h-7 rounded-full px-2.5 text-xs font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            {active ? (
              <motion.span
                layoutId={`role-pill-${name}`}
                transition={{ type: "spring", visualDuration: 0.25, bounce: 0.25 }}
                className="absolute inset-0 rounded-full border-2 border-ink bg-paper"
              />
            ) : null}
            <span className={cn("relative", active ? "text-ink" : "text-ink/65")}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** For members: leave the list (tap twice, so it isn't done by accident), then back to /lists. */
function LeaveList({ listId, currentUserId }: { listId: string; currentUserId: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Leave, go to /lists, THEN refresh: refreshing while this page is still open would reload a list
  // you can't see anymore and flash an error.
  const leave = useMutation({
    mutationFn: async () => {
      await removeMember(listId, currentUserId);
      await navigate({ to: "/lists" });
      queryClient.removeQueries({ queryKey: [...LISTS_KEY, listId], exact: true });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: LISTS_KEY }),
        queryClient.invalidateQueries({ queryKey: ["saved-recipes"] }),
      ]);
    },
  });
  const [confirming, setConfirming] = useState(false);

  // Asking again goes away after a few seconds
  useEffect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => setConfirming(false), 4000);
    return () => clearTimeout(timer);
  }, [confirming]);

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant={confirming ? "destructive-solid" : "destructive"}
        disabled={leave.isPending}
        onClick={() => (confirming ? leave.mutate() : setConfirming(true))}
      >
        {leave.isPending ? "Leaving..." : confirming ? "Tap again to leave" : "Leave list"}
      </Button>
      {leave.isError ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {leave.error.message}
        </p>
      ) : null}
    </div>
  );
}
