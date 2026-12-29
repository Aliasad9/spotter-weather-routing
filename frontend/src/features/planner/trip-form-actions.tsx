import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Spinner } from "../../components/spinner";

interface TripFormActionsProps {
  isLoading: boolean;
  onCancel?: () => void;
  onCancelEdit?: () => void;
}

const SECONDARY_BUTTON =
  "h-11 shrink-0 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2";

export function TripFormActions({
  isLoading,
  onCancel,
  onCancelEdit,
}: TripFormActionsProps) {
  return (
    <div className="flex gap-2 pt-1">
      <button
        type="submit"
        formNoValidate
        aria-disabled={isLoading}
        className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white shadow-sm shadow-teal-900/15 transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-70"
      >
        {isLoading ? (
          <>
            <Spinner className="h-4 w-4" />
            Planning routes…
          </>
        ) : (
          <>
            Plan route
            <HugeiconsIcon
              icon={ArrowRight01Icon}
              size={16}
              className="h-4 w-4"
              aria-hidden="true"
            />
          </>
        )}
      </button>
      {isLoading && onCancel ? (
        <button type="button" onClick={onCancel} className={SECONDARY_BUTTON}>
          Cancel
        </button>
      ) : null}
      {!isLoading && onCancelEdit ? (
        <button
          type="button"
          onClick={onCancelEdit}
          className={SECONDARY_BUTTON}
        >
          Cancel editing
        </button>
      ) : null}
    </div>
  );
}
