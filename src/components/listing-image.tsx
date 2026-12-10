"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

// A flat brand green. Remote and public-folder sources cannot supply their
// own blur hash, so every photo shares this while the file loads.
const BLUR_DATA_URL =
  "data:image/webp;base64,UklGRiwAAABXRUJQVlA4ICAAAABQAQCdASoIAAYABUB8JZgABAAAAP7qZWz/0nEFHQAAAA==";

export const CARD_IMAGE_SIZES =
  "(min-width: 1024px) 22rem, (min-width: 640px) 46vw, calc(100vw - 2rem)";
export const HERO_IMAGE_SIZES = "(min-width: 1024px) 48rem, 100vw";
export const THUMB_IMAGE_SIZES = "96px";

export function ListingImage({
  src,
  alt,
  sizes,
  preload = false,
  className,
}: {
  src: string;
  alt: string;
  sizes: string;
  preload?: boolean;
  className?: string;
}) {
  const [loaded, setLoaded] = useState(false);

  return (
    <>
      {loaded ? null : (
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-muted"
        />
      )}
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        preload={preload}
        placeholder="blur"
        blurDataURL={BLUR_DATA_URL}
        className={cn("object-cover", className)}
        onLoad={() => setLoaded(true)}
      />
    </>
  );
}

export function ListingPlaceholder({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        "absolute inset-0 flex flex-col items-center justify-center gap-2 bg-linear-to-br from-emerald-200 via-emerald-500 to-emerald-800 text-primary-foreground",
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-10"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
      </svg>
      <span className="text-xs font-semibold tracking-wide">Bustani</span>
    </div>
  );
}
