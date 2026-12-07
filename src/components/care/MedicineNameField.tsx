"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { catalogDetail, catalogMatches, catalogQuery, searchCatalog, type CatalogMedicine } from "@/lib/care/catalog";
import { Spinner } from "@/components/Spinner";

/** Long enough to skip the letters of a fast typist, short enough to feel instant. */
const DEBOUNCE_MS = 140;

/**
 * The medicine name box, with suggestions from `medicine_catalog` from the
 * first character. Picking one fills the name (and tells the form its shape);
 * the box stays free text, so a medicine the catalog lacks can still be typed.
 * If the search fails the list simply does not open.
 */
export function MedicineNameField({
  id,
  value,
  placeholder,
  invalid,
  describedBy,
  onChange,
  onPick,
  onBlur,
}: {
  id: string;
  value: string;
  placeholder: string;
  invalid: boolean;
  describedBy?: string;
  onChange: (name: string) => void;
  onPick: (item: CatalogMedicine) => void;
  onBlur: () => void;
}) {
  const t = useTranslations("care");
  // Only text the person typed here is searched: an existing medicine opened
  // for editing, or a name just picked, never pops the list by itself.
  const [typed, setTyped] = useState<string | null>(null);
  const [found, setFound] = useState<{ for: string; items: CatalogMedicine[] } | null>(null);
  const [active, setActive] = useState(-1);
  const listRef = useRef<HTMLUListElement>(null);

  const query = typed === null ? "" : catalogQuery(typed);
  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchCatalog(query, controller.signal)
        .then((items) => {
          if (controller.signal.aborted) return;
          setFound({ for: query, items });
          setActive(-1);
        })
        .catch(() => {
          if (!controller.signal.aborted) setFound({ for: query, items: [] });
        });
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  // While the next letter is being looked up, the last answer stays up but
  // only the rows that still match: the list narrows in place, does not blink
  // shut between keystrokes, and never offers something the text rules out.
  const loading = query !== "" && found?.for !== query;
  const items = !query || !found ? [] : loading ? found.items.filter((item) => catalogMatches(item, query)) : found.items;
  const open = items.length > 0;
  const listId = `${id}-suggestions`;

  function pick(item: CatalogMedicine) {
    setTyped(null);
    setFound(null);
    setActive(-1);
    onPick(item);
  }

  function move(to: number) {
    setActive(to);
    listRef.current?.children[to]?.scrollIntoView({ block: "nearest" });
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!open) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      move((active + 1) % items.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      move(active <= 0 ? items.length - 1 : active - 1);
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      pick(items[active]);
    } else if (event.key === "Escape") {
      setTyped(null);
    }
  }

  return (
    <div className="relative mt-2">
      <input
        id={id}
        required
        aria-required
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="next"
        className={`field w-full ${loading ? "pr-11" : ""} ${invalid ? "!border-danger" : ""}`}
        placeholder={placeholder}
        value={value}
        data-testid="med-name"
        onChange={(event) => {
          setTyped(event.target.value);
          onChange(event.target.value);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => {
          setTyped(null);
          onBlur();
        }}
      />
      {loading ? (
        <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink-2">
          <Spinner size={16} />
        </span>
      ) : null}
      {open ? (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={t("form.suggestions")}
          data-testid="med-suggestions"
          className="absolute inset-x-0 top-[calc(100%+6px)] z-20 max-h-[min(22rem,50svh)] overflow-y-auto overscroll-contain rounded-[18px] border border-[var(--sheet-line)] bg-[var(--sheet)] p-1.5 shadow-[var(--sheet-shadow-md)]"
        >
          {items.map((item, index) => {
            const detail = catalogDetail(item);
            return (
              <li
                key={item.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                data-testid="med-suggestion"
                // mousedown, not click: the input must not blur (and close
                // the list) before the choice lands.
                onMouseDown={(event) => {
                  event.preventDefault();
                  pick(item);
                }}
                onMouseEnter={() => setActive(index)}
                className={`flex min-h-12 cursor-pointer flex-col justify-center rounded-xl px-3 py-2 ${index === active ? "bg-accent-soft" : ""}`}
              >
                <span className="flex items-baseline gap-2">
                  <span className="min-w-0 truncate font-medium text-ink">{item.name}</span>
                  {item.nameBn ? <span className="shrink-0 text-small text-ink-2">{item.nameBn}</span> : null}
                </span>
                {detail ? <span className="truncate text-small text-ink-2">{detail}</span> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
