import { Alert02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

interface FormErrorBannerProps {
  message: string;
  id?: string;
}

export function FormErrorBanner({ message, id }: FormErrorBannerProps) {
  return (
    <div
      id={id}
      tabIndex={-1}
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs leading-5 text-red-900 outline-none"
    >
      <HugeiconsIcon
        icon={Alert02Icon}
        size={16}
        className="mt-0.5 h-4 w-4 shrink-0"
        aria-hidden="true"
      />
      <span>{message}</span>
    </div>
  );
}
