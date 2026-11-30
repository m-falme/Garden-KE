"use client";

import { Heart } from "lucide-react";
import { useSavedVenues } from "@/lib/saved-venues";

type SaveButtonProps = {
  slug: string;
  title: string;
  className?: string;
};

export function SaveButton({ slug, title, className = "" }: SaveButtonProps) {
  const { isSaved, toggle } = useSavedVenues();
  const saved = isSaved(slug);

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Remove ${title} from saved` : `Save ${title}`}
      onClick={() => toggle(slug)}
      className={`flex size-11 items-center justify-center rounded-full bg-background/90 ${className}`}
    >
      <Heart
        className={`size-5 text-primary ${saved ? "fill-primary" : ""}`}
        aria-hidden="true"
      />
    </button>
  );
}