import { cn } from "@/lib/utils";

export function OrchestraLogo({
  markOnly = false,
  className,
}: {
  markOnly?: boolean;
  className?: string;
}) {
  if (markOnly) {
    return (
      <img
        src="/brand/orchestra-mark-color.svg"
        alt="Orchestra"
        className={cn("aspect-square object-contain", className)}
      />
    );
  }

  return (
    <span className={cn("inline-flex items-center gap-1.5", className)} aria-label="Orchestra">
      <img
        src="/brand/orchestra-mark-color.svg"
        alt=""
        aria-hidden="true"
        className="h-full w-auto shrink-0 object-contain"
      />
      <img
        src="/brand/orchestra-wordmark-black.svg"
        alt=""
        aria-hidden="true"
        className="h-[62%] w-auto min-w-0 object-contain object-left"
      />
    </span>
  );
}
