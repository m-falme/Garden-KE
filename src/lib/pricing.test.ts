import { describe, expect, it } from "vitest";
import { buildQuote, getAddonOptions, missingRequiredAddon } from "@/lib/pricing";
import type { PublicVendor } from "@/lib/queries/vendors";
import type { PublicVenue } from "@/lib/queries/venues";

const karen: PublicVenue = {
  id: "venue-karen",
  slug: "karen-rose-garden",
  title: "Karen Rose Garden",
  description: "Test venue",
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
  is_simulated: false,
};

const kiambu: PublicVenue = {
  ...karen,
  id: "venue-kiambu",
  slug: "kiambu-road-lawn",
  area: "Kiambu Road",
  in_house_catering: "required",
  allows_outside_vendors: false,
};

const vendors: PublicVendor[] = [
  {
    id: "vendor-sound",
    name: "Mtaani Sound Co.",
    description: "PA system",
    category: "sound",
    area_coverage: ["Karen", "Kiambu Road"],
    client_price_kes: 6000,
    portfolio_images: [],
    image_url: null,
    image_alt: null,
    is_simulated: false,
  },
  {
    id: "vendor-catering",
    name: "Choma Masters Catering",
    description: "Nyama choma",
    category: "catering",
    area_coverage: ["Karen", "Kiambu Road"],
    client_price_kes: 28000,
    portfolio_images: [],
    image_url: null,
    image_alt: null,
    is_simulated: false,
  },
  {
    id: "vendor-photo",
    name: "Kuvuma Lens Photography",
    description: "Event photos",
    category: "photo",
    area_coverage: ["Karen", "Kiambu Road"],
    client_price_kes: 10000,
    portfolio_images: [],
    image_url: null,
    image_alt: null,
    is_simulated: false,
  },
];

describe("buildQuote", () => {
  it("charges only the base price when nothing is chosen", () => {
    const quote = buildQuote(karen, {}, vendors);

    expect(quote.totalKes).toBe(35000);
    expect(quote.lines).toHaveLength(0);
  });

  it("adds a platform vendor's client price", () => {
    const quote = buildQuote(
      karen,
      { sound: { fulfillment: "platform_vendor", vendorId: "vendor-sound" } },
      vendors,
    );

    expect(quote.totalKes).toBe(41000);
  });

  it("prices venue chefs separately and own vendors at zero", () => {
    const quote = buildQuote(
      karen,
      {
        catering: { fulfillment: "venue_included" },
        photo: { fulfillment: "bring_your_own" },
      },
      vendors,
    );

    expect(quote.totalKes).toBe(35000);
    expect(quote.hasSeparatelyPricedItems).toBe(true);
  });

  it("ignores a vendor from the wrong category", () => {
    const quote = buildQuote(
      karen,
      { photo: { fulfillment: "platform_vendor", vendorId: "vendor-sound" } },
      vendors,
    );

    expect(quote.totalKes).toBe(35000);
    expect(quote.lines).toHaveLength(0);
  });
});

describe("getAddonOptions", () => {
  it("offers three catering choices when venue catering is optional", () => {
    expect(getAddonOptions(karen, "catering", vendors)).toHaveLength(3);
  });

  it("offers only the venue chefs when venue catering is required", () => {
    const options = getAddonOptions(kiambu, "catering", vendors);

    expect(options).toHaveLength(1);
    expect(options[0]?.choice.fulfillment).toBe("venue_included");
  });

  it("marks a simulated vendor as a sample listing", () => {
    const options = getAddonOptions(karen, "sound", [
      { ...vendors[0]!, is_simulated: true },
    ]);
    const crew = options.find(
      (option) => option.choice.fulfillment === "platform_vendor",
    );

    expect(crew?.isSample).toBe(true);
  });

  it("requires the venue chefs when catering is required", () => {
    expect(missingRequiredAddon(kiambu, {})).toMatch(/in-house catering/);
    expect(
      missingRequiredAddon(kiambu, { catering: { fulfillment: "bring_your_own" } }),
    ).toMatch(/in-house catering/);
    expect(
      missingRequiredAddon(kiambu, { catering: { fulfillment: "venue_included" } }),
    ).toBeNull();
    expect(missingRequiredAddon(karen, {})).toBeNull();
  });

  it("offers no bring-your-own option when outside vendors are not allowed", () => {
    const options = getAddonOptions(kiambu, "sound", vendors);

    expect(options).toHaveLength(1);
    expect(options[0]?.choice.fulfillment).toBe("platform_vendor");
  });
});