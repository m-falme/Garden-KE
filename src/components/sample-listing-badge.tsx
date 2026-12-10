import { cn } from "@/lib/utils";

export function SampleListingBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full bg-background px-3 py-1 text-xs font-semibold text-foreground",
        className,
      )}
    >
      Sample listing
    </span>
  );
}
