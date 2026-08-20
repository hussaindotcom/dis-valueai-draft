import { cn } from "@/lib/utils";

export function OrchestraLogo({
  markOnly = false,
  animated = false,
  className,
}: {
  markOnly?: boolean;
  animated?: boolean;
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
    <span className={cn("inline-flex items-center gap-2", className)} aria-label="Orchestra">
      <span className="relative aspect-square h-full shrink-0" aria-hidden="true">
        {animated ? (
          <>
            <img
              src="/brand/orchestra-mark-animated.gif"
              alt=""
              className="absolute inset-0 size-full object-contain motion-reduce:hidden"
            />
            <img
              src="/brand/orchestra-mark-color.svg"
              alt=""
              className="absolute inset-0 hidden size-full object-contain motion-reduce:block"
            />
          </>
        ) : (
          <img
            src="/brand/orchestra-mark-color.svg"
            alt=""
            className="absolute inset-0 size-full object-contain"
          />
        )}
      </span>
      <img
        src="/brand/orchestra-wordmark-black.svg"
        alt=""
        aria-hidden="true"
        className="h-[58%] w-auto min-w-0 object-contain object-left"
      />
    </span>
  );
}
