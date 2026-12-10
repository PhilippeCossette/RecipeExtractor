import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, Reorder, useDragControls } from "motion/react";
import { SketchIcon, type SketchGeometry } from "sketchicon";
import { Cancel01Icon, DragDropVerticalIcon, Heading01Icon, PlusSignIcon } from "@sketchicon/hugeicons";
import { cn } from "cn";

/**
 * One row in an editable list. Rows are objects with their own id (not plain strings) so React
 * keeps each input on its row when rows are added, removed or dragged around.
 * `kind`: steps can have section titles ("Dough") between them.
 */
export type Row = { id: string; text: string; kind: "item" | "section" };

export const newRow = (text = "", kind: Row["kind"] = "item"): Row => ({ id: crypto.randomUUID(), text, kind });

/**
 * A list you build one row at a time: "Add ingredient" adds an input, Enter adds the next one,
 * Backspace on an empty row removes it, the X removes any row, and the handle drags rows into
 * another order.
 *  - `multiline`: rows are text boxes that grow (steps); Shift+Enter makes a new line in one.
 *  - `numbered`: a number before each item (steps), counting only items, not sections.
 *  - `sectionLabel`: also offer "Add section" (a title row, like "Dough", between steps).
 *  - `autoFocus`: type in it right away (and start a first row if it's empty).
 */
export function EditableRows({
  rows,
  onChange,
  addLabel,
  sectionLabel,
  placeholder,
  multiline = false,
  numbered = false,
  autoFocus = false,
  itemName,
}: {
  rows: Row[];
  onChange: (rows: Row[]) => void;
  addLabel: string;
  sectionLabel?: string;
  placeholder: (index: number) => string;
  multiline?: boolean;
  numbered?: boolean;
  autoFocus?: boolean;
  /** For screen readers: "Ingredient 3", "Step 2". */
  itemName: string;
}) {
  const fields = useRef(new Map<string, HTMLInputElement | HTMLTextAreaElement>());
  const listRef = useRef<HTMLDivElement>(null);
  /** The row to put the cursor in once it has rendered. */
  const [focusId, setFocusId] = useState<string | null>(null);

  useEffect(() => {
    if (!focusId) return;
    const field = fields.current.get(focusId);
    if (field) {
      field.focus();
      setFocusId(null);
    }
  }, [focusId, rows]);

  // Opened at this part ("Add your own ingredients"): scroll here and type in it
  useEffect(() => {
    if (!autoFocus) return;
    listRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    if (rows.length === 0) {
      const row = newRow();
      onChange([row]);
      setFocusId(row.id);
    } else {
      setFocusId(rows[rows.length - 1].id);
    }
    // Once, when the editor opens
  }, []);

  const add = (kind: Row["kind"], after?: string) => {
    const row = newRow("", kind);
    const at = after ? rows.findIndex((r) => r.id === after) + 1 : rows.length;
    onChange([...rows.slice(0, at), row, ...rows.slice(at)]);
    setFocusId(row.id);
  };
  const update = (id: string, text: string) => onChange(rows.map((r) => (r.id === id ? { ...r, text } : r)));
  const remove = (id: string, focusPrevious = false) => {
    const index = rows.findIndex((r) => r.id === id);
    onChange(rows.filter((r) => r.id !== id));
    if (focusPrevious && index > 0) setFocusId(rows[index - 1].id);
  };

  const onKeyDown = (row: Row, e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault(); // not a submit, not a new line: the next row
      add("item", row.id);
    } else if (e.key === "Backspace" && row.text === "") {
      e.preventDefault();
      remove(row.id, true);
    }
  };

  // Numbers count items only, so a section title doesn't take a number
  let n = 0;
  const numbers = rows.map((r) => (r.kind === "item" ? ++n : null));

  return (
    <div ref={listRef} className="flex flex-col gap-2">
      {rows.length ? (
        <Reorder.Group axis="y" values={rows} onReorder={onChange} className="flex flex-col gap-2">
          <AnimatePresence initial={false}>
            {rows.map((row, i) => (
              <RowItem
                key={row.id}
                row={row}
                number={numbered ? numbers[i] : null}
                label={row.kind === "section" ? "Section title" : `${itemName} ${numbers[i]}`}
                placeholder={row.kind === "section" ? "Section, like Dough" : placeholder(numbers[i] ?? 1)}
                multiline={multiline && row.kind === "item"}
                fieldRef={(el) => {
                  if (el) fields.current.set(row.id, el);
                  else fields.current.delete(row.id);
                }}
                onText={(text) => update(row.id, text)}
                onKeyDown={(e) => onKeyDown(row, e)}
                onRemove={() => remove(row.id)}
              />
            ))}
          </AnimatePresence>
        </Reorder.Group>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <AddButton icon={PlusSignIcon} onClick={() => add("item")}>
          {addLabel}
        </AddButton>
        {sectionLabel ? (
          <AddButton icon={Heading01Icon} onClick={() => add("section")}>
            {sectionLabel}
          </AddButton>
        ) : null}
      </div>
    </div>
  );
}

function RowItem({
  row,
  number,
  label,
  placeholder,
  multiline,
  fieldRef,
  onText,
  onKeyDown,
  onRemove,
}: {
  row: Row;
  number: number | null;
  label: string;
  placeholder: string;
  multiline: boolean;
  fieldRef: (el: HTMLInputElement | HTMLTextAreaElement | null) => void;
  onText: (text: string) => void;
  onKeyDown: (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  onRemove: () => void;
}) {
  // Dragging starts from the handle only, so selecting text in the input never moves the row
  const drag = useDragControls();
  const section = row.kind === "section";
  const fieldClass = cn(
    "min-w-0 flex-1 rounded-lg border-2 bg-card px-3 py-2 text-base outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/80 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/20 md:text-sm",
    section ? "border-ink bg-doodle-lilac font-heading font-semibold" : "border-input",
  );

  return (
    <Reorder.Item
      value={row}
      dragListener={false}
      dragControls={drag}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ type: "spring", visualDuration: 0.2, bounce: 0.2 }}
      className={cn("flex items-start gap-2", section && "mt-2")}
    >
      <button
        type="button"
        aria-label={`Drag to move ${label}`}
        onPointerDown={(e) => drag.start(e)}
        className="grid h-10 w-6 shrink-0 cursor-grab touch-none place-items-center rounded-md text-ink/40 outline-none hover:text-ink active:cursor-grabbing"
      >
        <SketchIcon icon={DragDropVerticalIcon} size={18} roughness={1} aria-hidden />
      </button>

      {number != null ? (
        <span
          aria-hidden
          className="mt-1 grid size-8 shrink-0 place-items-center rounded-full border-2 border-ink bg-doodle-sky font-heading text-sm font-bold"
        >
          {number}
        </span>
      ) : null}

      {multiline ? (
        <textarea
          ref={fieldRef}
          value={row.text}
          rows={2}
          aria-label={label}
          placeholder={placeholder}
          onChange={(e) => onText(e.target.value)}
          onKeyDown={onKeyDown}
          // Grows with what's typed
          className={cn(fieldClass, "field-sizing-content min-h-16 resize-none leading-relaxed")}
        />
      ) : (
        <input
          ref={fieldRef}
          value={row.text}
          aria-label={label}
          placeholder={placeholder}
          onChange={(e) => onText(e.target.value)}
          onKeyDown={onKeyDown}
          className={cn(fieldClass, "h-10")}
        />
      )}

      <button
        type="button"
        aria-label={`Remove ${label}`}
        onClick={onRemove}
        className="grid size-10 shrink-0 place-items-center rounded-full text-ink/65 outline-none hover:bg-destructive/10 hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        <SketchIcon icon={Cancel01Icon} size={16} roughness={2} aria-hidden />
      </button>
    </Reorder.Item>
  );
}

/** "Add ingredient" / "Add step" / "Add section": a dashed pill that adds a row. */
function AddButton({ icon, onClick, children }: { icon: SketchGeometry; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 rounded-full border-2 border-dashed border-ink/40 bg-paper/60 px-3.5 py-2 text-sm font-bold text-ink outline-none transition-colors hover:border-ink hover:bg-paper focus-visible:ring-3 focus-visible:ring-ring/40"
    >
      <SketchIcon icon={icon} size={16} roughness={2} aria-hidden />
      {children}
    </button>
  );
}
