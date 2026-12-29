interface ExampleConfirmationProps {
  onReplace: () => void;
  onKeep: () => void;
}

export function ExampleConfirmation({
  onReplace,
  onKeep,
}: ExampleConfirmationProps) {
  return (
    <div
      role="group"
      aria-label="Replace current trip with example"
      className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-950"
    >
      <p className="font-semibold">Replace your current trip with the example?</p>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={onReplace}
          className="min-h-11 rounded-lg bg-amber-900 px-3 text-xs font-semibold text-white hover:bg-amber-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-800 focus-visible:ring-offset-2"
        >
          Replace trip
        </button>
        <button
          type="button"
          onClick={onKeep}
          className="min-h-11 rounded-lg border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-950 hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-800 focus-visible:ring-offset-2"
        >
          Keep my trip
        </button>
      </div>
    </div>
  );
}
