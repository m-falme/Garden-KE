"use client";

import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SampleListingBadge } from "@/components/sample-listing-badge";
import {
  HERO_IMAGE_SIZES,
  ListingImage,
  ListingPlaceholder,
  THUMB_IMAGE_SIZES,
} from "@/components/listing-image";
import type { ListingPhoto } from "@/lib/listing-images";

export function VenueGallery({
  title,
  photos,
  showSampleBadge,
}: {
  title: string;
  photos: ListingPhoto[];
  showSampleBadge: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [dragStart, setDragStart] = useState<number | null>(null);
  const count = photos.length;
  const selected = photos[index] ?? null;

  function go(next: number) {
    if (count === 0) return;
    setIndex((next + count) % count);
  }

  return (
    <section aria-roledescription="carousel" aria-label={`Photos of ${title}`}>
      <div
        className="relative aspect-[3/2] overflow-hidden bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring lg:aspect-[16/10]"
        tabIndex={0}
        style={{ touchAction: "pan-y" }}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            go(index + 1);
          } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            go(index - 1);
          } else if (event.key === "Home") {
            event.preventDefault();
            go(0);
          } else if (event.key === "End") {
            event.preventDefault();
            go(count - 1);
          }
        }}
        onPointerDown={(event) => setDragStart(event.clientX)}
        onPointerUp={(event) => {
          if (dragStart === null) return;
          const delta = event.clientX - dragStart;
          if (delta > 48) go(index - 1);
          else if (delta < -48) go(index + 1);
          setDragStart(null);
        }}
        onPointerCancel={() => setDragStart(null)}
      >
        {selected ? (
          <ListingImage
            src={selected.src}
            alt={selected.alt}
            sizes={HERO_IMAGE_SIZES}
            preload={index === 0}
          />
        ) : (
          <ListingPlaceholder label={`${title}. No photo yet.`} />
        )}
        {showSampleBadge && (
          <SampleListingBadge className="absolute bottom-4 left-4 z-10" />
        )}
        {count > 1 && (
          <>
            <GalleryStep
              label="Previous photo"
              className="left-3"
              onClick={() => go(index - 1)}
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </GalleryStep>
            <GalleryStep
              label="Next photo"
              className="right-3"
              onClick={() => go(index + 1)}
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </GalleryStep>
          </>
        )}
        <p className="sr-only" aria-live="polite">
          {count === 0
            ? "No photo yet"
            : `Photo ${index + 1} of ${count}. ${selected?.alt ?? ""}`}
        </p>
        <p className="sr-only">Use the left and right arrow keys to change the photo.</p>
        {count > 1 && (
          <p className="absolute right-3 bottom-3 z-10 rounded-full bg-background/90 px-3 py-1 text-xs font-semibold">
            {index + 1} / {count}
          </p>
        )}
      </div>
      {count > 1 && (
        <ul className="flex gap-2 overflow-x-auto px-4 py-3">
          {photos.map((photo, photoIndex) => {
            const current = photoIndex === index;
            return (
              <li key={photo.src} className="shrink-0">
                <button
                  type="button"
                  aria-current={current ? "true" : undefined}
                  aria-label={`Show photo ${photoIndex + 1}: ${photo.alt}`}
                  onClick={() => setIndex(photoIndex)}
                  className={`relative h-16 w-24 overflow-hidden rounded-lg border-2 ${
                    current ? "border-primary" : "border-transparent"
                  }`}
                >
                  <ListingImage
                    src={photo.src}
                    alt=""
                    sizes={THUMB_IMAGE_SIZES}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function GalleryStep({
  label,
  className,
  onClick,
  children,
}: {
  label: string;
  className: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`absolute top-1/2 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 text-foreground ${className}`}
    >
      {children}
    </button>
  );
}
