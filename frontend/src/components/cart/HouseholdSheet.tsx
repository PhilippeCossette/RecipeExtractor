import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SketchIcon } from "sketchicon";
import { Cancel01Icon, Home09Icon, PencilEdit02Icon, Share08Icon, Tick02Icon } from "@sketchicon/hugeicons";
import { householdInviteUrl } from "@/api/cart";
import { PersonAvatar } from "@/components/lists/PersonAvatar";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import {
  useCreateHouseholdInvite,
  useRemoveHouseholdMember,
  useRenameHousehold,
  useRevokeHouseholdInvite,
} from "@/hooks/useCart";
import type { Household } from "@/types/cart";

const ICON_ROUGHNESS = 3;
const peopleLabel = (n: number) => (n === 1 ? "Just you for now" : `${n} people share this cart`);

/**
 * The household sheet (from the cart page): invite the people you live with, see who's in, rename it
 * (owner), remove someone (owner) or leave. Everyone in the household shares one cart.
 */
export function HouseholdSheet({
  household,
  currentUserId,
  open,
  onOpenChange: setOpen,
}: {
  household: Household;
  currentUserId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const owner = household.role === "owner";
  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerContent className="bg-background text-ink">
        <div className="flex min-h-0 w-full flex-1 flex-col gap-4 overflow-y-auto overscroll-contain *:shrink-0 px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6">
          <div className="flex items-end gap-3">
            <div className="min-w-0 flex-1">
              <DrawerTitle className="font-heading text-xl leading-tight font-semibold text-ink">Household</DrawerTitle>
              <DrawerDescription className="text-xs font-semibold text-ink/60">
                {peopleLabel(household.people.length)}
              </DrawerDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Done
            </Button>
          </div>

          <HouseholdName household={household} canRename={owner} />
          <InviteLink household={household} canTurnOff={owner} />

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-bold text-ink/70">People</h3>
            <ul className="overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-doodle">
              {household.people.map((person) => (
                <PersonRow
                  key={person.id}
                  person={person}
                  isYou={person.id === currentUserId}
                  canRemove={owner && person.id !== currentUserId}
                />
              ))}
            </ul>
          </section>

          {household.people.length > 1 ? <LeaveHousehold currentUserId={currentUserId} onLeft={() => setOpen(false)} /> : null}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

/** The household's name, with a pencil to rename it (owner). */
function HouseholdName({ household, canRename }: { household: Household; canRename: boolean }) {
  const rename = useRenameHousehold();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(household.name);
  useEffect(() => setName(household.name), [household.name]);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const next = name.trim();
    if (!next || next === household.name) return setEditing(false);
    rename.mutate(next, { onSuccess: () => setEditing(false) });
  };

  return (
    <section className="flex items-center gap-3 rounded-2xl border-2 border-ink bg-doodle-lemon p-3 shadow-doodle">
      <span className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper">
        <SketchIcon icon={Home09Icon} size={20} roughness={ICON_ROUGHNESS} aria-hidden />
      </span>
      {editing ? (
        <form onSubmit={save} className="flex min-w-0 flex-1 items-center gap-2">
          <Input
            autoFocus
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            aria-label="Household name"
            className="h-10 bg-paper"
          />
          <Button type="submit" size="sm" disabled={rename.isPending}>
            {rename.isPending ? "Saving..." : "Save"}
          </Button>
        </form>
      ) : (
        <>
          <span className="min-w-0 flex-1 truncate font-heading text-lg font-semibold">{household.name}</span>
          {canRename ? (
            <button
              type="button"
              aria-label="Rename household"
              onClick={() => setEditing(true)}
              className="grid size-9 shrink-0 place-items-center rounded-full outline-none hover:bg-ink/10 focus-visible:ring-3 focus-visible:ring-ring/40"
            >
              <SketchIcon icon={PencilEdit02Icon} size={18} roughness={ICON_ROUGHNESS} aria-hidden />
            </button>
          ) : null}
        </>
      )}
      {rename.isError ? <p className="sr-only" role="alert">{rename.error.message}</p> : null}
    </section>
  );
}

/** The invite link: make it, copy it, share it; the owner can turn it off. */
function InviteLink({ household, canTurnOff }: { household: Household; canTurnOff: boolean }) {
  const create = useCreateHouseholdInvite();
  const revoke = useRevokeHouseholdInvite();
  const [copied, setCopied] = useState(false);
  const url = household.inviteToken ? householdInviteUrl(household.inviteToken) : null;
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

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
      await navigator.share({ title: household.name, text: `Join "${household.name}" and share our grocery cart`, url });
    } catch {
      // Closed the share sheet
    }
  };
  const error = create.error ?? revoke.error;

  return (
    <section className="flex flex-col gap-3 rounded-2xl border-2 border-ink bg-doodle-mint p-4 shadow-doodle">
      <div>
        <h3 className="font-heading text-base leading-tight font-semibold">Invite the people you live with</h3>
        <p className="text-xs font-semibold text-ink/70">
          They join your household and you all share one cart: what anyone adds or ticks, everyone sees.
        </p>
      </div>

      {url ? (
        <>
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
          {canTurnOff ? (
            <button
              type="button"
              disabled={revoke.isPending}
              onClick={() => revoke.mutate()}
              className="self-start text-xs font-bold text-ink/60 underline-offset-2 hover:text-destructive hover:underline disabled:opacity-50"
            >
              {revoke.isPending ? "Turning off..." : "Turn off link (people who joined stay)"}
            </button>
          ) : null}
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

function PersonRow({
  person,
  isYou,
  canRemove,
}: {
  person: Household["people"][number];
  isYou: boolean;
  canRemove: boolean;
}) {
  const remove = useRemoveHouseholdMember();
  return (
    <li className="flex min-h-14 items-center gap-3 border-b-2 border-dashed border-ink/15 px-3 py-2 last:border-b-0">
      <PersonAvatar person={person} />
      <span className="min-w-0 flex-1 truncate text-sm font-bold">
        {person.name}
        {isYou ? <span className="font-semibold text-ink/50"> (you)</span> : null}
      </span>
      {person.role === "owner" ? (
        <span className="rounded-full border-2 border-ink bg-doodle-lemon px-2 py-0.5 text-[11px] font-bold">Owner</span>
      ) : null}
      {canRemove ? (
        <button
          type="button"
          aria-label={`Remove ${person.name}`}
          disabled={remove.isPending}
          onClick={() => remove.mutate(person.id)}
          className="grid size-8 shrink-0 place-items-center rounded-full text-ink/50 outline-none transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50"
        >
          <SketchIcon icon={Cancel01Icon} size={16} roughness={2} aria-hidden />
        </button>
      ) : null}
    </li>
  );
}

/** Leave the household (tap twice). You get your own empty cart; the shared one stays with the others. */
function LeaveHousehold({ currentUserId, onLeft }: { currentUserId: string; onLeft: () => void }) {
  const leave = useRemoveHouseholdMember();
  const [confirming, setConfirming] = useState(false);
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
        onClick={() => (confirming ? leave.mutate(currentUserId, { onSuccess: onLeft }) : setConfirming(true))}
      >
        {leave.isPending ? "Leaving..." : confirming ? "Tap again to leave" : "Leave household"}
      </Button>
      {leave.isError ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {leave.error.message}
        </p>
      ) : null}
    </div>
  );
}
