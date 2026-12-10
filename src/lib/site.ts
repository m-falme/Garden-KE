import type { Metadata } from "next";
import {
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  OG_LOCALE,
  SITE_DESCRIPTION,
  SITE_NAME,
} from "@/lib/brand";

/**
 * Reserved TLD. Used when NEXT_PUBLIC_SITE_URL is missing so a build
 * (including CI) can emit canonical URLs without claiming a real domain.
 */
export const PLACEHOLDER_SITE_URL = "https://example.invalid";

export const NOINDEX: NonNullable<Metadata["robots"]> = {
  index: false,
  follow: false,
};

export const DEFAULT_OG_IMAGE = {
  url: "/opengraph-image",
  width: OG_IMAGE_WIDTH,
  height: OG_IMAGE_HEIGHT,
  alt: "Bustani, gardens and lawns for gatherings in Kenya",
} as const;

function isBareOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      url.username === "" &&
      url.password === "" &&
      url.pathname === "/" &&
      url.search === "" &&
      url.hash === ""
    );
  } catch {
    return false;
  }
}

/**
 * Public origin for canonical URLs, Open Graph, robots and the sitemap.
 * A missing or non-origin value falls back to the placeholder host.
 */
export function getSiteUrl(): URL {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim() ?? "";
  if (isBareOrigin(raw)) return new URL(raw);
  return new URL(PLACEHOLDER_SITE_URL);
}

export function absoluteUrl(origin: string, path: string): string {
  const base = origin.endsWith("/") ? origin : `${origin}/`;
  return new URL(path, base).href;
}

export function publicPageMetadata(input: {
  title: string;
  description: string;
  path: string;
  absoluteTitle?: boolean;
}): Metadata {
  const title = input.absoluteTitle
    ? { absolute: input.title }
    : input.title;

  return {
    title,
    description: input.description,
    alternates: { canonical: input.path },
    openGraph: {
      type: "website",
      locale: OG_LOCALE,
      siteName: SITE_NAME,
      title: input.title,
      description: input.description,
      url: input.path,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: [DEFAULT_OG_IMAGE.url],
    },
  };
}

export { SITE_DESCRIPTION, SITE_NAME };
