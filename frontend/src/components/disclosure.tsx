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
          <span className="text-xs font-semibold text-teal-800">
            <span className="group-open:hidden">Show</span>
            <span className="hidden group-open:inline">Hide</span>
          </span>
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition group-open:rotate-180 group-open:border-teal-300 group-open:bg-teal-50 group-open:text-teal-800"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                d="m6 9 6 6 6-6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </span>
      </summary>
      <div className="border-t border-slate-100">{children}</div>
    </details>
  );
}
