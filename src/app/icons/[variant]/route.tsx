import { ImageResponse } from "next/og";
import { iconArt } from "@/lib/icon-art";
import { ICON_VARIANTS, isIconVariant } from "@/lib/pwa-icons";

export function generateStaticParams() {
  return Object.keys(ICON_VARIANTS).map((variant) => ({ variant }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ variant: string }> },
) {
  const { variant } = await params;

  if (!isIconVariant(variant)) {
    return new Response("Not found", { status: 404 });
  }

  const { size, glyphRatio } = ICON_VARIANTS[variant];

  return new ImageResponse(iconArt(Math.round(size * glyphRatio)), {
    width: size,
    height: size,
  });
}