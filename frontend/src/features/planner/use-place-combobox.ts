import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
} from "react";
import type { GeocodeResult, Place } from "./planner-types";
import { usePlaceSearch } from "./use-place-search";

export function usePlaceCombobox(
  value: Place | null,
  onChange: (place: Place | null) => void,
) {
  const [query, setQuery] = useState(value?.label ?? "");
  const [open, setOpen] = useState(false);
  const [reopen, setReopen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (value) {
      setQuery(value.label);
      setOpen(false);
      setReopen(false);
      setActiveIndex(-1);
    }
  }, [value]);

  const showDropdown = open && query.trim().length >= 2 && (!value || reopen);
  const search = usePlaceSearch(query, showDropdown);
  const results = search.status === "ready" ? search.results : [];

  useEffect(() => {
    if (!showDropdown || search.status !== "ready") {
      return;
    }
    if (results.length === 0) {
      setActiveIndex(-1);
      return;
    }
    if (activeIndex < 0 || activeIndex >= results.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, results.length, search.status, showDropdown]);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    setQuery(event.target.value);
    setOpen(true);
    setReopen(false);
    setActiveIndex(-1);
    if (value) {
      onChange(null);
    }
  }

  function selectResult(result: GeocodeResult | Place) {
    onChange({
      label: result.label,
      lat: result.lat,
      lon: result.lon,
      timezone: result.timezone ?? null,
    });
    setQuery(result.label);
    setOpen(false);
    setReopen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
  }

  function clearSelection() {
    setQuery("");
    setOpen(false);
    setReopen(false);
    setActiveIndex(-1);
    onChange(null);
    inputRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      if (value) {
        setReopen(true);
      }
      if (results.length > 0) {
        setActiveIndex((previous) =>
          previous < results.length - 1 ? previous + 1 : 0,
        );
      }
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (value) {
        setReopen(true);
      }
      if (results.length > 0) {
        setActiveIndex((previous) =>
          previous <= 0 ? results.length - 1 : previous - 1,
        );
      }
      return;
    }
    if (event.key === "Enter" && showDropdown) {
      event.preventDefault();
      const active = results[activeIndex] ?? results[0];
      if (active) {
        selectResult(active);
      }
      return;
    }
    if (event.key === "Escape") {
      setOpen(false);
      setReopen(false);
      setActiveIndex(-1);
    }
  }

  function handleFocus() {
    if (query.trim().length >= 2) {
      setOpen(true);
      if (value) {
        setReopen(true);
      }
    }
  }

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    const root = event.currentTarget.closest("[data-place-field]");
    if (!root?.contains(event.relatedTarget as Node | null)) {
      setOpen(false);
      setReopen(false);
    }
  }

  return {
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
  };
}
