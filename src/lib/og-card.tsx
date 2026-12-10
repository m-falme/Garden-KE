import type { ReactElement } from "react";
import { BRAND_CREAM, BRAND_GREEN, OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH } from "@/lib/brand";
import { formatPlace } from "@/lib/place";

export const OG_SIZE = { width: OG_IMAGE_WIDTH, height: OG_IMAGE_HEIGHT };
export const OG_CONTENT_TYPE = "image/png";

const FONT = "geist";

function leafMark(size: number, on: "cream" | "green"): ReactElement {
  const glyph = Math.round(size * 0.62);
  const background = on === "cream" ? BRAND_GREEN : BRAND_CREAM;
  const stroke = on === "cream" ? BRAND_CREAM : BRAND_GREEN;
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        background,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <svg width={glyph} height={glyph} viewBox="0 0 24 24" fill="none">
        <path
          d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"
          stroke={stroke}
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"
          stroke={stroke}
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function defaultOgCard(): ReactElement {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: BRAND_CREAM,
        color: BRAND_GREEN,
        fontFamily: FONT,
      }}
    >
      <div style={{ width: 28, height: "100%", background: BRAND_GREEN }} />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "64px 72px",
          gap: 28,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          {leafMark(72, "cream")}
          <div style={{ fontSize: 42 }}>Bustani</div>
        </div>
        <div style={{ fontSize: 64, lineHeight: 1.1, width: 980 }}>
          Gardens and lawns for gatherings in Kenya
        </div>
        <div style={{ fontSize: 32 }}>Nairobi</div>
      </div>
    </div>
  );
}

export function venueOgCard(venue: {
  title: string;
  area: string;
  priceLabel: string;
  sample: boolean;
}): ReactElement {
  const priceLine = venue.sample
    ? `Sample listing. ${venue.priceLabel}`
    : venue.priceLabel;

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: BRAND_GREEN,
        color: BRAND_CREAM,
        fontFamily: FONT,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          padding: "48px 64px 0",
        }}
      >
        {leafMark(56, "green")}
        <div style={{ fontSize: 34 }}>Bustani</div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          padding: "40px 64px 0",
          gap: 18,
        }}
      >
        <div style={{ fontSize: 60, lineHeight: 1.05, width: 1040 }}>{venue.title}</div>
        <div style={{ fontSize: 34, display: "flex" }}>{formatPlace(venue.area)}</div>
      </div>
      <div style={{ display: "flex", marginTop: "auto", padding: "0 64px 56px", fontSize: 36 }}>
        {priceLine}
      </div>
    </div>
  );
}
