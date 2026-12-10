import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import { BRAND_CREAM, BRAND_GREEN, SITE_NAME } from "@/lib/brand";
import { ICON_VARIANTS } from "@/lib/pwa-icons";

describe("web app manifest", () => {
  it("matches the icons and colours in the repo", () => {
    const app = manifest();

    expect(app.name).toBe(SITE_NAME);
    expect(app.short_name).toBe(SITE_NAME);
    expect(app.start_url).toBe("/");
    expect(app.display).toBe("standalone");
    expect(app.theme_color).toBe(BRAND_GREEN);
    expect(app.background_color).toBe(BRAND_CREAM);
    expect(app.lang).toBe("en-KE");

    const icons = app.icons ?? [];
    expect(icons.some((icon) => icon.purpose === "maskable")).toBe(true);
    expect(icons.map((icon) => icon.sizes).sort()).toEqual([
      "192x192",
      "512x512",
      "512x512",
    ]);

    for (const icon of icons) {
      const variant = icon.src.split("/").pop() ?? "";
      expect(ICON_VARIANTS).toHaveProperty(variant);
    }
  });
});
