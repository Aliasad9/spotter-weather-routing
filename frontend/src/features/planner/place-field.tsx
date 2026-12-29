import type { Place } from "./planner-types";
import { PlaceSuggestions } from "./place-suggestions";
import { usePlaceCombobox } from "./use-place-combobox";

interface PlaceFieldProps {
  id: string;
  label: string;
  placeholder: string;
  accent: "origin" | "destination";
  value: Place | null;
  error?: string | null;
  onChange: (place: Place | null) => void;
}

export function PlaceField({
  id,
  label,
  placeholder,
  accent,
  value,
  error,
  onChange,
}: PlaceFieldProps) {
  const {
    query,
    activeIndex,
    showDropdown,
    search,
    inputRef,
    handleChange,
    handleKeyDown,
    handleFocus,
    handleBlur,
    clearSelection,
    selectResult,
    setActiveIndex,
  } = usePlaceCombobox(value, onChange);

  const dotClass =
    accent === "origin"
      ? "border-teal-700 bg-teal-700"
      : "border-slate-500 bg-white";

  return (
    <div className="relative" data-place-field>
      <label
        htmlFor={id}
        className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-600"
      >
        <span
          className={`inline-block h-2.5 w-2.5 rounded-full border-2 ${dotClass}`}
          aria-hidden="true"
        />
        {label}
      </label>
      <div className="relative">
        <svg
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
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
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          aria-activedescendant={
            showDropdown && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined
          }
          value={query}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={placeholder}
          className={`h-11 w-full rounded-xl border bg-white pl-9 pr-12 text-base text-slate-900 shadow-xs outline-none transition placeholder:text-slate-500 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 sm:text-sm ${
            error ? "border-red-400" : "border-slate-200"
          }`}
        />
        {query.length > 0 ? (
          <button
            type="button"
            onClick={clearSelection}
            aria-label={`Clear ${label.toLowerCase()}`}
            className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-r-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        ) : null}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-red-700">
          {error}
        </p>
      ) : null}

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
