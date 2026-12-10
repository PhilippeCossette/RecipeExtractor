import { useEffect, useRef, useState, type ReactNode } from "react";
import { SketchIcon } from "sketchicon";
import { Cancel01Icon, Search01Icon } from "@sketchicon/hugeicons";
import { cn } from "cn";

/**
 * Doodle search box: a white pill with a search icon and a clear (×) button.
 * Typing is instant on screen; `onChange` is called after a short pause (so the URL and the list
 * don't update on every key). A new `value` from outside (e.g. "Clear filters") replaces what's typed.
 */
export function SearchField({
  value,
  onChange,
  placeholder,
  label,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** For screen readers, e.g. "Search recipes". */
  label: string;
  className?: string;
}) {
  const [text, setText] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  // Remember the last value we sent, so our own update coming back doesn't overwrite newer typing
  const sent = useRef(value);

  useEffect(() => {
    if (value !== sent.current) {
      sent.current = value;
      setText(value);
    }
  }, [value]);

  useEffect(() => {
    if (text === sent.current) return;
    const timer = setTimeout(() => {
      sent.current = text;
      onChange(text);
    }, 200);
    return () => clearTimeout(timer);
  }, [text, onChange]);

  const clear = () => {
    setText("");
    sent.current = "";
    onChange("");
    inputRef.current?.focus();
  };

  return (
    <label
      className={cn(
        "flex h-12 min-w-0 items-center gap-2 rounded-full border-2 border-ink bg-paper pr-1.5 pl-4 text-ink shadow-doodle-sm transition-shadow",
        "focus-within:ring-3 focus-within:ring-ring/30",
        className,
      )}
    >
      <SketchIcon icon={Search01Icon} size={20} roughness={2} aria-hidden className="shrink-0 text-ink/70" />
      <input
        ref={inputRef}
        type="search"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        aria-label={label}
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && text) {
            e.preventDefault();
            clear();
          }
        }}
        // text-base on phones: iOS zooms into inputs with smaller text
        className="h-full min-w-0 flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-medium placeholder:text-ink/45 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      {text ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={clear}
          className="grid size-9 shrink-0 place-items-center rounded-full text-ink/70 outline-none transition-colors hover:bg-muted hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          <SketchIcon icon={Cancel01Icon} size={16} roughness={2} aria-hidden />
        </button>
      ) : null}
    </label>
  );
}

/** A filter chip: white when off, a pastel sticker when on. Use in a horizontally scrolling row. */
export function FilterChip({
  active,
  onClick,
  color = "bg-doodle-sky",
  children,
}: {
  active: boolean;
  onClick: () => void;
  /** The pastel when it's on. */
  color?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border-2 border-ink px-3 text-sm font-bold whitespace-nowrap text-ink outline-none transition-[background-color,box-shadow,translate] duration-150",
        "focus-visible:ring-3 focus-visible:ring-ring/40 active:translate-y-0.5",
        active ? cn(color, "shadow-doodle-sm") : "bg-paper hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}
