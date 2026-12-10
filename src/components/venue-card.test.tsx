import { describe, expect, it, vi } from "vitest";
import { createElement, type ImgHTMLAttributes } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { VenueCard } from "@/components/venue-card";
import type { PublicVenue } from "@/lib/queries/venues";

vi.mock("next/image", () => ({
  default: (props: ImgHTMLAttributes<HTMLImageElement> & { fill?: boolean }) =>
    createElement("img", {
      alt: props.alt,
      src: typeof props.src === "string" ? props.src : "",
    }),
}));

const venue: PublicVenue = {
  id: "venue-karen",
  slug: "karen-rose-garden",
  title: "Karen Rose Garden",
  description: "A walled rose garden",
  space_type: "garden",
  area: "Karen",
  capacity_max: 80,
  base_price_kes: 35000,
  includes_tents: true,
  includes_chairs: true,
  in_house_catering: "optional",
  allows_outside_vendors: true,
  images: [],
  cover_image_url: null,
  cover_image_alt: null,
  gallery: [],
  is_simulated: true,
};

describe("venue card photos", () => {
  it("paints the sample badge over a cover photo", () => {
    const html = renderToStaticMarkup(
      createElement(VenueCard, {
        venue: {
          ...venue,
          cover_image_url: "/images/sample/karen-rose-garden-cover.webp",
          cover_image_alt: "Rose beds beside a lawn",
        },
      }),
    );

    expect(html).toContain("Sample listing");
    expect(html).toContain('alt="Rose beds beside a lawn"');
    expect(html.indexOf("karen-rose-garden-cover.webp")).toBeGreaterThan(-1);
    expect(html.indexOf("karen-rose-garden-cover.webp")).toBeLessThan(
      html.indexOf("Sample listing"),
    );
  });

  it("shows the branded placeholder and keeps the sample badge when there is no photo", () => {
    const html = renderToStaticMarkup(createElement(VenueCard, { venue }));

    expect(html).toContain("Sample listing");
    expect(html).toContain("No photo yet");
    expect(html).toContain("Bustani");
    expect(html).not.toContain("<img");
  });

  it("does not badge a real listing", () => {
    const html = renderToStaticMarkup(
      createElement(VenueCard, {
        venue: {
          ...venue,
          is_simulated: false,
          cover_image_url: "/images/sample/karen-rose-garden-cover.webp",
          cover_image_alt: "Rose beds beside a lawn",
        },
      }),
    );

    expect(html).not.toContain("Sample listing");
    expect(html).toContain("Rose beds beside a lawn");
  });
});
