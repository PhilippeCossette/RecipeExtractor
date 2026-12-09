import { cn } from "cn";
import { STACK_COLORS } from "@/components/CardStack";
import { RecipeImage } from "@/components/RecipeImage";
import type { ListPerson } from "@/types/list";

/** A pastel picked from the person's id, so someone always gets the same colour. */
function personColor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return STACK_COLORS[Math.abs(hash) % STACK_COLORS.length];
}

/** Round doodle avatar: the person's picture, or their first letter on a pastel. */
export function PersonAvatar({
  person,
  className,
}: {
  person: Pick<ListPerson, "id" | "name" | "image">;
  /** Size and extras, e.g. "size-9 text-sm". */
  className?: string;
}) {
  const initial = person.name.trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-ink font-heading text-sm font-bold text-ink",
        personColor(person.id),
        className,
      )}
    >
      <RecipeImage src={person.image} alt="" className="size-full object-cover" fallback={initial} />
    </span>
  );
}

/** Overlapping avatars (the first few people), e.g. on the Share button. */
export function AvatarStack({ people, max = 3 }: { people: ListPerson[]; max?: number }) {
  const shown = people.slice(0, max);
  const more = people.length - shown.length;
  return (
    <span className="flex items-center">
      {shown.map((person) => (
        <PersonAvatar key={person.id} person={person} className="-ml-2 size-7 text-xs first:ml-0" />
      ))}
      {more > 0 ? (
        <span className="-ml-2 grid size-7 place-items-center rounded-full border-2 border-ink bg-paper text-[11px] font-bold">
          +{more}
        </span>
      ) : null}
    </span>
  );
}
