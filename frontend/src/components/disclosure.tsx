import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ReactNode } from "react";

interface DisclosureProps {
  title: string;
  meta?: string;
  children: ReactNode;
  className?: string;
}

export function Disclosure({
  title,
  meta,
  children,
  className = "",
}: DisclosureProps) {
  return (
    <details
      className={`group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-slate-300 open:border-slate-300 open:shadow-sm ${className}`}
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-slate-900">
            {title}
          </span>
          {meta ? (
            <span className="mt-0.5 block text-xs font-medium text-slate-600">
              {meta}
            </span>
          ) : null}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className="text-xs font-semibold text-slate-600 transition group-hover:text-slate-900">
            <span className="group-open:hidden">Show</span>
            <span className="hidden group-open:inline">Hide</span>
          </span>
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition group-hover:border-slate-300 group-hover:text-slate-900 group-open:rotate-180"
          >
            <HugeiconsIcon
              icon={ArrowDown01Icon}
              size={16}
              className="h-4 w-4"
              aria-hidden="true"
            />
          </span>
        </span>
      </summary>
      <div className="border-t border-slate-100">{children}</div>
    </details>
  );
}
