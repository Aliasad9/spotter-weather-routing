import { Spinner } from "../../components/spinner";
import { formatPlaceSubtitle } from "../../domain/format";
import type { GeocodeResult } from "./planner-types";
import type { PlaceSearchState } from "./use-place-search";

interface PlaceSuggestionsProps {
  id: string;
  search: PlaceSearchState;
  activeIndex: number;
  onSelect: (result: GeocodeResult) => void;
  onHover: (index: number) => void;
}

export function PlaceSuggestions({
  id,
  search,
  activeIndex,
  onSelect,
  onHover,
}: PlaceSuggestionsProps) {
  const results = search.status === "ready" ? search.results : [];

  return (
    <div className="absolute z-30 mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-1 shadow-xl shadow-slate-900/10">
      {search.status === "loading" ? (
        <p
          role="status"
          className="flex items-center gap-2 px-3 py-2.5 text-xs text-slate-600"
        >
          <Spinner className="h-3.5 w-3.5" />
          Searching places…
        </p>
      ) : null}
      {search.status === "error" ? (
        <p role="alert" className="px-3 py-2.5 text-xs text-red-700">
          {search.message}
        </p>
      ) : null}
      {search.status === "ready" && results.length === 0 ? (
        <p role="status" className="px-3 py-2.5 text-xs text-slate-600">
          No matching places. Try a city and state.
        </p>
      ) : null}
      <ul
        id={`${id}-listbox`}
        role="listbox"
        aria-label="Place suggestions"
        className={results.length > 0 ? "max-h-64 overflow-y-auto" : "hidden"}
      >
        {results.map((result, index) => {
          const details = formatPlaceSubtitle(result.layer, result.timezone);
          return (
            <li
              key={`${result.label}-${result.lat}-${result.lon}`}
              id={`${id}-option-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              onMouseDown={(event) => {
                event.preventDefault();
                onSelect(result);
              }}
              onMouseEnter={() => onHover(index)}
              className={`cursor-pointer rounded-lg px-3 py-2.5 text-left transition ${
                index === activeIndex ? "bg-teal-50" : "bg-transparent"
              }`}
            >
              <span className="block text-sm font-medium text-slate-900">
                {result.label}
              </span>
              {details ? (
                <span className="mt-0.5 block text-xs text-slate-600">
                  {details}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
