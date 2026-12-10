import { useEffect, useRef, useState, type ReactNode } from "react";
import { SketchIcon, type SketchGeometry } from "sketchicon";
import {
  CheckListIcon,
  Clock01Icon,
  CookingPotIcon,
  Delete02Icon,
  FireIcon,
  ImageAdd02Icon,
  KitchenUtensilsIcon,
  UserGroupIcon,
} from "@sketchicon/hugeicons";
import { cn } from "cn";
import { EditableRows, newRow, type Row } from "@/components/EditableRows";
import type { FillPart } from "@/components/RecipeResult";
import { RecipeImage } from "@/components/RecipeImage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { InstructionStep, PhotoChange, RecipeFields } from "@/types/recipe";
import { shrinkImage } from "@/utils/shrinkImage";

const ICON_ROUGHNESS = 3;

const EMPTY: RecipeFields = {
  title: "",
  description: null,
  yield: null,
  timesMinutes: { prep: null, cook: null, total: null },
  ingredients: [],
  instructions: [],
};

/** Steps as rows: a section title row before each section's first step. */
function stepsToRows(steps: InstructionStep[]): Row[] {
  const rows: Row[] = [];
  let section: string | null = null;
  for (const step of steps) {
    if (step.section && step.section !== section) rows.push(newRow(step.section, "section"));
    section = step.section;
    rows.push(newRow(step.text));
  }
  return rows;
}

/** Rows back to steps: each step belongs to the section title above it. Empty rows are dropped. */
function rowsToSteps(rows: Row[]): InstructionStep[] {
  let section: string | null = null;
  const steps: InstructionStep[] = [];
  for (const row of rows) {
    const text = row.text.trim();
    if (row.kind === "section") section = text || null;
    else if (text) steps.push({ section, text });
  }
  return steps;
}

const rowTexts = (rows: Row[]) => rows.map((r) => r.text.trim()).filter(Boolean);

/** Placeholders for new rows, so an empty one shows what to write. */
const INGREDIENT_EXAMPLES = ["2 cups flour", "1 cup butter, cold", "3 apples", "1 tsp cinnamon"];
const STEP_EXAMPLES = ["Mix the flour and butter.", "Roll out the dough.", "Bake 45 minutes at 375°F."];

const toText = (n: number | null) => (n == null ? "" : String(n));
const toMinutes = (text: string) => {
  const n = Number.parseInt(text, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

/**
 * Write a recipe, or fill in / fix one: name, description, serves and times (the four stat stickers),
 * then ingredients and steps built one row at a time (EditableRows), steps with optional sections.
 * `focus`: the part to scroll to and type in first ("Add your own ingredients" opens it there).
 * Total time left empty is prep + cook.
 * `initialImage`: the recipe's photo now. The photo picked (or removed) is passed to `onSave` with the fields.
 */
export function RecipeEditor({
  initial,
  initialImage = null,
  focus,
  submitLabel,
  onSave,
  onCancel,
}: {
  initial?: RecipeFields;
  initialImage?: string | null;
  focus?: FillPart;
  submitLabel: string;
  /** Throw to show the error above the buttons. */
  onSave: (fields: RecipeFields, photo: PhotoChange) => Promise<unknown>;
  onCancel: () => void;
}) {
  const start = initial ?? EMPTY;
  const [title, setTitle] = useState(start.title);
  const [description, setDescription] = useState(start.description ?? "");
  const [serves, setServes] = useState(start.yield ?? "");
  const [prep, setPrep] = useState(toText(start.timesMinutes.prep));
  const [cook, setCook] = useState(toText(start.timesMinutes.cook));
  const [total, setTotal] = useState(toText(start.timesMinutes.total));
  const [ingredients, setIngredients] = useState(() => start.ingredients.map((text) => newRow(text)));
  const [steps, setSteps] = useState(() => stepsToRows(start.instructions));
  const [photo, setPhoto] = useState<PhotoChange>({ kind: "keep" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Opened at the stats ("Fill in"): scroll to them and type in "Serves". Ingredients and steps do their own.
  const servesRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focus !== "details" || !servesRef.current) return;
    servesRef.current.scrollIntoView({ block: "center", behavior: "smooth" });
    servesRef.current.focus({ preventScroll: true });
    // Once, when the editor opens
  }, []);

  const autoTotal = (toMinutes(prep) ?? 0) + (toMinutes(cook) ?? 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError("Give your recipe a name.");
    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          title: title.trim(),
          description: description.trim() || null,
          yield: serves.trim() || null,
          timesMinutes: {
            prep: toMinutes(prep),
            cook: toMinutes(cook),
            total: toMinutes(total) ?? (autoTotal > 0 ? autoTotal : null),
          },
          ingredients: rowTexts(ingredients),
          instructions: rowsToSteps(steps),
        },
        photo,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the recipe.");
      setSaving(false);
    }
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-6 text-ink">
      <Section title="Photo">
        <PhotoField current={initialImage} value={photo} onChange={setPhoto} disabled={saving} />
      </Section>

      <Section title="About it">
        <Field label="Name">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={300}
            placeholder="Grandma's apple pie"
          />
        </Field>
        <Field label="Description" optional>
          <TextArea
            value={description}
            onChange={setDescription}
            rows={2}
            maxLength={5000}
            placeholder="What makes it good, where it's from..."
          />
        </Field>
      </Section>

      <Section title="Serves and times">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatField label="Serves" icon={UserGroupIcon} color="bg-doodle-mint">
            <Input
              ref={servesRef}
              value={serves}
              onChange={(e) => setServes(e.target.value)}
              maxLength={100}
              placeholder="4"
            />
          </StatField>
          <StatField label="Prep (min)" icon={KitchenUtensilsIcon} color="bg-doodle-pink">
            <MinutesInput value={prep} onChange={setPrep} placeholder="15" />
          </StatField>
          <StatField label="Cook (min)" icon={FireIcon} color="bg-doodle-lemon">
            <MinutesInput value={cook} onChange={setCook} placeholder="30" />
          </StatField>
          <StatField label="Total (min)" icon={Clock01Icon} color="bg-doodle-sky">
            <MinutesInput value={total} onChange={setTotal} placeholder={autoTotal > 0 ? String(autoTotal) : "45"} />
          </StatField>
        </div>
      </Section>

      <Section
        title="Ingredients"
        icon={CheckListIcon}
        hint="With the amount, like 2 cups flour. Enter adds the next one."
      >
        <EditableRows
          rows={ingredients}
          onChange={setIngredients}
          addLabel="Add ingredient"
          itemName="Ingredient"
          placeholder={(i) => INGREDIENT_EXAMPLES[(i - 1) % INGREDIENT_EXAMPLES.length]}
          autoFocus={focus === "ingredients"}
        />
      </Section>

      <Section
        title="Steps"
        icon={CookingPotIcon}
        hint="One step at a time. Sections split them up, like Dough and Filling."
      >
        <EditableRows
          rows={steps}
          onChange={setSteps}
          addLabel="Add step"
          sectionLabel="Add section"
          itemName="Step"
          placeholder={(i) => STEP_EXAMPLES[(i - 1) % STEP_EXAMPLES.length]}
          multiline
          numbered
          autoFocus={focus === "steps"}
        />
      </Section>

      {error ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="lg" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={saving}>
          {saving ? "Saving..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}

/**
 * The recipe's photo: shows it (or a dashed "Add a photo" box), with Change and Remove.
 * A picked photo is shrunk right away (see shrinkImage), so a bad file shows its error here, not on save.
 */
function PhotoField({
  current,
  value,
  onChange,
  disabled,
}: {
  current: string | null;
  value: PhotoChange;
  onChange: (photo: PhotoChange) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A picked photo is shown from memory until it's uploaded
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (value.kind !== "new") return setPreview(null);
    const url = URL.createObjectURL(value.blob);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  const shown = value.kind === "new" ? preview : value.kind === "remove" ? null : current;
  const hasPhoto = value.kind === "new" || (value.kind === "keep" && Boolean(current));

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setPreparing(true);
    try {
      onChange({ kind: "new", blob: await shrinkImage(file) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't open that photo.");
    } finally {
      setPreparing(false);
    }
  };
  const open = () => inputRef.current?.click();

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = ""; // picking the same file again still counts
        }}
      />
      {hasPhoto && shown ? (
        <div className="relative overflow-hidden rounded-2xl border-2 border-ink shadow-doodle-sm">
          <RecipeImage
            src={shown}
            alt="The recipe's photo"
            className="aspect-video w-full object-cover"
            fallback={<div className="aspect-video w-full bg-muted" />}
          />
          <div className="absolute right-3 bottom-3 flex gap-2">
            <Button type="button" variant="paper" pill onClick={open} disabled={disabled || preparing}>
              <SketchIcon icon={ImageAdd02Icon} size={18} aria-hidden />
              {preparing ? "Getting it ready..." : "Change photo"}
            </Button>
            <Button
              type="button"
              variant="paper"
              size="circle"
              aria-label="Remove photo"
              title="Remove photo"
              onClick={() => onChange(current ? { kind: "remove" } : { kind: "keep" })}
              disabled={disabled || preparing}
            >
              <SketchIcon icon={Delete02Icon} size={18} aria-hidden />
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={open}
          disabled={disabled || preparing}
          className="flex aspect-[16/7] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/40 bg-muted text-ink/70 transition-colors outline-none hover:border-ink hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-60"
        >
          <SketchIcon icon={ImageAdd02Icon} size={32} roughness={ICON_ROUGHNESS} aria-hidden />
          <span className="font-bold">{preparing ? "Getting it ready..." : "Add a photo"}</span>
          <span className="text-xs font-semibold text-ink/50">From your phone or computer</span>
        </button>
      )}
      {value.kind === "remove" ? (
        <p className="text-xs font-semibold text-ink/60">
          The photo comes off when you save.{" "}
          <button type="button" className="text-primary underline" onClick={() => onChange({ kind: "keep" })}>
            Undo
          </button>
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function Section({
  title,
  icon,
  hint,
  children,
}: {
  title: string;
  icon?: SketchGeometry;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="flex items-center gap-2 text-xl">
          {icon ? <SketchIcon icon={icon} size={22} roughness={ICON_ROUGHNESS} aria-hidden /> : null}
          {title}
        </h2>
        {hint ? <p className="text-xs font-semibold text-ink/60">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** A label above its input. The input is the label's child, so clicking the label focuses it. */
function Field({ label, optional, children }: { label: string; optional?: boolean; children: ReactNode }) {
  return (
    <Label className="flex flex-col items-stretch gap-2 font-bold">
      <span>
        {label} {optional ? <span className="font-semibold text-ink/50">(optional)</span> : null}
      </span>
      {children}
    </Label>
  );
}

/** One of the four stat stickers, as an input: same colour and icon as on the recipe. */
function StatField({
  label,
  icon,
  color,
  children,
}: {
  label: string;
  icon: SketchGeometry;
  color: string;
  children: ReactNode;
}) {
  return (
    <label className={cn("flex flex-col gap-2 rounded-2xl border-2 border-ink p-3", color)}>
      <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-ink/70 uppercase">
        <SketchIcon icon={icon} size={16} roughness={ICON_ROUGHNESS} aria-hidden />
        {label}
      </span>
      {children}
    </label>
  );
}

function MinutesInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <Input
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
      inputMode="numeric"
      maxLength={5}
      placeholder={placeholder}
    />
  );
}

/** A multi-line input with the same look as <Input>. */
function TextArea({
  value,
  onChange,
  ref,
  className,
  ...props
}: Omit<React.ComponentProps<"textarea">, "onChange" | "value"> & {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "w-full min-w-0 rounded-lg border-2 border-input bg-card px-3 py-2 text-base leading-relaxed shadow-doodle-sm transition-[color,border-color,box-shadow] outline-none placeholder:text-muted-foreground/80 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/20 md:text-sm",
        className,
      )}
      {...props}
    />
  );
}
