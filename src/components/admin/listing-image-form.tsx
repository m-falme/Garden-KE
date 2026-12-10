"use client";

import { useState, useTransition } from "react";
import {
  updateVendorImage,
  updateVenueImages,
} from "@/app/actions/admin-listings";
import {
  CARD_IMAGE_SIZES,
  ListingImage,
  ListingPlaceholder,
} from "@/components/listing-image";
import { SampleListingBadge } from "@/components/sample-listing-badge";
import {
  isAllowedImageUrl,
  parseGalleryLines,
  type GalleryImage,
} from "@/lib/listing-images";

const FIELD_CLASS =
  "w-full rounded-xl border bg-background px-3 py-2 text-sm";

export function VenueImageForm({
  id,
  slug,
  title,
  isSimulated,
  coverImageUrl,
  coverImageAlt,
  gallery,
}: {
  id: string;
  slug: string;
  title: string;
  isSimulated: boolean;
  coverImageUrl: string;
  coverImageAlt: string;
  gallery: GalleryImage[];
}) {
  const [coverUrl, setCoverUrl] = useState(coverImageUrl);
  const [coverAlt, setCoverAlt] = useState(coverImageAlt);
  const [galleryText, setGalleryText] = useState(
    gallery.map((item) => `${item.url} | ${item.alt}`).join("\n"),
  );
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();
  const preview = isAllowedImageUrl(coverUrl.trim()) ? coverUrl.trim() : null;
  const galleryPreview = parseGalleryLines(galleryText);

  return (
    <form
      className="flex flex-col gap-3 rounded-2xl border bg-card p-4"
      onSubmit={(event) => {
        event.preventDefault();
        setMessage(null);
        setSaved(false);
        startTransition(async () => {
          const result = await updateVenueImages({
            id,
            slug,
            coverImageUrl: coverUrl,
            coverImageAlt: coverAlt,
            galleryText,
          });
          if (result.ok) {
            setSaved(true);
            return;
          }
          setMessage(result.error);
        });
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-lg font-bold">{title}</h2>
        {isSimulated && <SampleListingBadge />}
      </div>
      <PhotoPreview
        src={preview}
        alt={coverAlt.trim() || `${title}. No photo yet.`}
        label={title}
      />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Cover URL
        <input
          value={coverUrl}
          onChange={(event) => setCoverUrl(event.target.value)}
          className={FIELD_CLASS}
          placeholder="/images/sample/example.webp"
          autoComplete="off"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Cover description
        <input
          value={coverAlt}
          onChange={(event) => setCoverAlt(event.target.value)}
          className={FIELD_CLASS}
          placeholder="What the photo shows"
          autoComplete="off"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Gallery
        <textarea
          value={galleryText}
          onChange={(event) => setGalleryText(event.target.value)}
          rows={4}
          className={FIELD_CLASS}
          placeholder={"/images/sample/example.webp | A short description"}
        />
      </label>
      <p className="text-xs text-muted-foreground">
        One photo per line: URL, a vertical bar, then a description. Paths under
        /images, or a public Supabase Storage URL. Uploading files is a follow-up.
      </p>
      {galleryText.trim() !== "" && !galleryPreview.ok && (
        <p className="text-sm text-destructive">{galleryPreview.error}</p>
      )}
      {galleryPreview.ok && galleryPreview.gallery.length > 0 && (
        <ul className="flex gap-2 overflow-x-auto">
          {galleryPreview.gallery.map((item) => (
            <li
              key={`${item.url}-${item.alt}`}
              className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-muted"
            >
              <ListingImage src={item.url} alt={item.alt} sizes="96px" />
            </li>
          ))}
        </ul>
      )}
      <FormStatus message={message} saved={saved} pending={isPending} />
    </form>
  );
}

export function VendorImageForm({
  id,
  name,
  isSimulated,
  imageUrl,
  imageAlt,
}: {
  id: string;
  name: string;
  isSimulated: boolean;
  imageUrl: string;
  imageAlt: string;
}) {
  const [url, setUrl] = useState(imageUrl);
  const [alt, setAlt] = useState(imageAlt);
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();
  const preview = isAllowedImageUrl(url.trim()) ? url.trim() : null;

  return (
    <form
      className="flex flex-col gap-3 rounded-2xl border bg-card p-4"
      onSubmit={(event) => {
        event.preventDefault();
        setMessage(null);
        setSaved(false);
        startTransition(async () => {
          const result = await updateVendorImage({
            id,
            imageUrl: url,
            imageAlt: alt,
          });
          if (result.ok) {
            setSaved(true);
            return;
          }
          setMessage(result.error);
        });
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-lg font-bold">{name}</h2>
        {isSimulated && <SampleListingBadge />}
      </div>
      <PhotoPreview
        src={preview}
        alt={alt.trim() || `${name}. No photo yet.`}
        label={name}
      />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Image URL
        <input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          className={FIELD_CLASS}
          placeholder="/images/sample/example.webp"
          autoComplete="off"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Description
        <input
          value={alt}
          onChange={(event) => setAlt(event.target.value)}
          className={FIELD_CLASS}
          placeholder="What the photo shows"
          autoComplete="off"
        />
      </label>
      <p className="text-xs text-muted-foreground">
        A path under /images, or a public Supabase Storage URL. Uploading files
        is a follow-up.
      </p>
      <FormStatus message={message} saved={saved} pending={isPending} />
    </form>
  );
}

function PhotoPreview({
  src,
  alt,
  label,
}: {
  src: string | null;
  alt: string;
  label: string;
}) {
  return (
    <div className="relative aspect-[3/2] max-w-sm overflow-hidden rounded-xl bg-muted">
      {src ? (
        <ListingImage src={src} alt={alt} sizes={CARD_IMAGE_SIZES} />
      ) : (
        <ListingPlaceholder label={`${label}. No photo yet.`} />
      )}
    </div>
  );
}

function FormStatus({
  message,
  saved,
  pending,
}: {
  message: string | null;
  saved: boolean;
  pending: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="submit"
        disabled={pending}
        className="h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
      >
        {pending ? "Saving..." : "Save photos"}
      </button>
      {message && <p className="text-sm text-destructive">{message}</p>}
      {saved && !message && (
        <p className="text-sm text-muted-foreground">Saved.</p>
      )}
    </div>
  );
}
