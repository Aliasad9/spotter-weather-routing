import { Loading03Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

interface SpinnerProps {
  className?: string;
  label?: string;
}

export function Spinner({ className = "h-4 w-4", label }: SpinnerProps) {
  return (
    <HugeiconsIcon
      icon={Loading03Icon}
      size={16}
      className={`motion-safe:animate-spin ${className}`}
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
