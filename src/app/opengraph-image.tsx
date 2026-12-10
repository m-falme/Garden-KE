import { ImageResponse } from "next/og";
import { defaultOgCard, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og-card";

export const alt = "Bustani, gardens and lawns for gatherings in Kenya";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function OpenGraphImage() {
  return new ImageResponse(defaultOgCard(), { ...OG_SIZE });
}
