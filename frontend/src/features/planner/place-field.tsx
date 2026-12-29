import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import type { Place } from "./planner-types";
import { PlaceSuggestions } from "./place-suggestions";
import { usePlaceSearch } from "./use-place-search";

interface PlaceFieldProps {
  id: string;
  label: string;
  placeholder: string;
  accent: "origin" | "destination";
  value: Place | null;
  onChange: (place: Place | null) => void;
}

export function PlaceField({
  id,
  label,
  placeholder,
  accent,
  value,
  onChange,
}: PlaceFieldProps) {
  const [query, setQuery] = useState(value?.label ?? "");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (value) {
      setQuery(value.label);
      setOpen(false);
      setActiveIndex(-1);
    }
  }, [value]);

  const showDropdown = open && !value && query.trim().length >= 2;
  const search = usePlaceSearch(query, showDropdown);
  const results = search.status === "ready" ? search.results : [];

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    setQuery(event.target.value);
    setOpen(true);
    setActiveIndex(-1);
    if (value) {
      onChange(null);
    }
  }

  function selectResult(result: Place) {
    onChange({ label: result.label, lat: result.lat, lon: result.lon });
    setQuery(result.label);
    setOpen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
  }

  function clearSelection() {
    setQuery("");
    setOpen(false);
    setActiveIndex(-1);
    onChange(null);
    inputRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      if (results.length > 0) {
        setActiveIndex((previous) =>
          previous < results.length - 1 ? previous + 1 : 0,
        );
      }
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length > 0) {
        setActiveIndex((previous) =>
          previous <= 0 ? results.length - 1 : previous - 1,
        );
      }
      return;
    }
    if (event.key === "Enter" && showDropdown && activeIndex >= 0) {
      const active = results[activeIndex];
      if (active) {
        event.preventDefault();
        selectResult(active);
      }
      return;
    }
    if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  const dotClass =
    accent === "origin"
      ? "border-teal-600 bg-teal-600"
      : "border-slate-400 bg-white";

  return (
    <div className="relative">
      <label
        htmlFor={id}
        className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500"
      >
        <span
          className={`inline-block h-2.5 w-2.5 rounded-full border-2 ${dotClass}`}
          aria-hidden="true"
        />
        {label}
      </label>
      <div className="relative">
        <svg
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path d="M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21Z" />
          <circle cx="12" cy="9.5" r="2.4" />
        </svg>
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={showDropdown}
          aria-controls={`${id}-listbox`}
          aria-autocomplete="list"
          aria-activedescendant={
            showDropdown && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined
          }
          value={query}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (!value && query.trim().length >= 2) {
              setOpen(true);
            }
          }}
          onBlur={(event) => {
            if (!event.currentTarget.parentElement?.parentElement?.contains(event.relatedTarget)) {
              setOpen(false);
            }
          }}
          placeholder={placeholder}
          className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-9 text-sm text-slate-900 shadow-xs outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
        />
        {query.length > 0 ? (
          <button
            type="button"
            onClick={clearSelection}
            aria-label={`Clear ${label.toLowerCase()}`}
            className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        ) : null}
      </div>

      {showDropdown ? (
        <PlaceSuggestions
          id={id}
          search={search}
          activeIndex={activeIndex}
          onSelect={selectResult}
          onHover={setActiveIndex}
        />
      ) : null}
    </div>
  );
}
