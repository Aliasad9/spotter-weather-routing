import { Spinner } from "../../components/spinner";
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
    <ul
      id={`${id}-listbox`}
      role="listbox"
      className="absolute z-30 mt-1.5 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl shadow-slate-900/10"
    >
      {search.status === "loading" ? (
        <li className="flex items-center gap-2 px-3 py-2.5 text-xs text-slate-500">
          <Spinner className="h-3.5 w-3.5" />
          Searching places…
        </li>
      ) : null}
      {search.status === "error" ? (
        <li className="px-3 py-2.5 text-xs text-red-700">{search.message}</li>
      ) : null}
      {search.status === "ready" && results.length === 0 ? (
        <li className="px-3 py-2.5 text-xs text-slate-500">
          No matching places. Try a city and state.
        </li>
      ) : null}
      {results.map((result, index) => {
        const details = [result.layer, result.timezone]
          .filter((item): item is string => Boolean(item))
          .join(" · ");
        return (
          <li key={`${result.label}-${result.lat}-${result.lon}`}>
            <button
              type="button"
              id={`${id}-option-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              onMouseDown={(event) => {
                event.preventDefault();
                onSelect(result);
              }}
              onMouseEnter={() => onHover(index)}
              className={`w-full rounded-lg px-3 py-2 text-left transition ${
                index === activeIndex ? "bg-teal-50" : "bg-transparent"
              }`}
            >
              <span className="block text-sm font-medium text-slate-800">
                {result.label}
              </span>
              {details ? (
                <span className="mt-0.5 block text-[11px] capitalize text-slate-500">
                  {details}
                </span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
