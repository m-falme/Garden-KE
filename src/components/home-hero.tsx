import Link from "next/link";
import {
  HERO_IMAGE_SIZES,
  ListingImage,
} from "@/components/listing-image";

const PHOTOS = [
  {
    src: "/images/sample/ngong-hills-view-lawn-cover.webp",
    alt: "Golden grassland and rounded hills under a late-day sky",
    className: "aspect-[16/10]",
  },
  {
    src: "/images/sample/karen-rose-garden-cover.webp",
    alt: "Rose beds in bloom beside a green lawn, with trees behind the garden",
    className: "aspect-[3/2]",
  },
  {
    src: "/images/sample/kiambu-road-lawn-1.webp",
    alt: "An open lawn in a leafy garden under a bright sky",
    className: "aspect-[3/2]",
  },
] as const;

export function HomeHero() {
  return (
    <section className="mx-auto grid w-full max-w-6xl gap-6 px-4 pt-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:pt-10">
      <div className="flex flex-col gap-4">
        <p className="text-sm font-semibold tracking-wide text-leaf uppercase">
          Gardens for gatherings in Kenya
        </p>
        <h1 className="font-heading text-display font-bold tracking-tight text-balance">
          Book the garden. Hold the date. Pay the rest on the day.
        </h1>
        <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
          Bustani is where you request a private garden, lawn, or courtyard,
          then add sound, catering, or photography. A quote holds the date for
          24 hours. A 30% deposit keeps it. The other 70% is paid on the day,
          outside the app.
        </p>
        <form action="/#spaces" className="flex flex-col gap-2 sm:flex-row">
          <label className="sr-only" htmlFor="hero-search">
            Search spaces
          </label>
          <input
            id="hero-search"
            name="q"
            type="search"
            placeholder="Area, garden, lawn, or courtyard"
            className="h-12 w-full rounded-full border bg-card px-4 text-base"
          />
          <button
            type="submit"
            className="h-12 shrink-0 rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground"
          >
            Search spaces
          </button>
        </form>
        <div className="flex flex-wrap gap-3">
          <Link
            href="#how-it-works"
            className="inline-flex h-11 items-center text-sm font-semibold text-primary underline decoration-primary/40 underline-offset-2"
          >
            How a booking works
          </Link>
          <Link
            href="/vendors"
            className="inline-flex h-11 items-center text-sm font-semibold text-primary underline decoration-primary/40 underline-offset-2"
          >
            Browse vendors
          </Link>
        </div>
      </div>

      <figure>
        <div className={`relative overflow-hidden rounded-2xl bg-muted ${PHOTOS[0].className}`}>
          <ListingImage
            src={PHOTOS[0].src}
            alt={PHOTOS[0].alt}
            sizes={HERO_IMAGE_SIZES}
            preload
          />
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {PHOTOS.slice(1).map((photo) => (
            <div
              key={photo.src}
              className={`relative overflow-hidden rounded-2xl bg-muted ${photo.className}`}
            >
              <ListingImage
                src={photo.src}
                alt={photo.alt}
                sizes="(min-width: 1024px) 16rem, 50vw"
              />
            </div>
          ))}
        </div>
        <figcaption className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Garden photographs, including hills in Kenya. A listing marked Sample
          listing is an example, not the place in the photograph.
        </figcaption>
      </figure>
    </section>
  );
}
