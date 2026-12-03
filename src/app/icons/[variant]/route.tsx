import { ImageResponse } from "next/og";
import { iconArt } from "@/lib/icon-art";

const VARIANTS = {
  "192": { size: 192, glyphRatio: 0.6 },
  "512": { size: 512, glyphRatio: 0.6 },
  maskable: { size: 512, glyphRatio: 0.46 },
} as const satisfies Record<string, { size: number; glyphRatio: number }>;

type VariantName = keyof typeof VARIANTS;

function isVariantName(value: string): value is VariantName {
  return Object.hasOwn(VARIANTS, value);
}

export function generateStaticParams() {
  return Object.keys(VARIANTS).map((variant) => ({ variant }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ variant: string }> },
) {
  const { variant } = await params;

  if (!isVariantName(variant)) {
    return new Response("Not found", { status: 404 });
  }

  const { size, glyphRatio } = VARIANTS[variant];

  return new ImageResponse(iconArt(Math.round(size * glyphRatio)), {
    width: size,
    height: size,
  });
}