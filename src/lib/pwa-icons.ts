import type { MetadataRoute } from "next";

export const ICON_VARIANTS = {
  "192": { size: 192, glyphRatio: 0.6 },
  "512": { size: 512, glyphRatio: 0.6 },
  maskable: { size: 512, glyphRatio: 0.46 },
} as const satisfies Record<string, { size: number; glyphRatio: number }>;

export type IconVariant = keyof typeof ICON_VARIANTS;

export function isIconVariant(value: string): value is IconVariant {
  return Object.hasOwn(ICON_VARIANTS, value);
}

export const MANIFEST_ICONS: NonNullable<MetadataRoute.Manifest["icons"]> = [
  { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
  { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
  {
    src: "/icons/maskable",
    sizes: "512x512",
    type: "image/png",
    purpose: "maskable",
  },
];
