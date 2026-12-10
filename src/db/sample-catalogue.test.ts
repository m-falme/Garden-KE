import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  new URL("../../supabase/migrations/20261210233000_sample_catalogue.sql", import.meta.url),
  "utf8",
);

const AREAS = [
  "Karen",
  "Lavington",
  "Runda",
  "Kitisuru",
  "Muthaiga",
  "Gigiri",
  "Westlands",
  "Kileleshwa",
  "Ngong",
  "Rongai",
  "Kitengela",
  "Syokimau",
  "Athi River",
  "Kiambu Road",
  "Ruaka",
  "Limuru",
  "Tigoni",
  "Ruiru",
  "Thika Road",
  "Juja",
  "Machakos",
  "Naivasha",
  "Nanyuki",
];

describe("sample catalogue migration", () => {
  it("seeds an idempotent sample catalogue and no contact details", () => {
    expect(sql).toMatch(/on conflict \(slug\) do nothing/);
    expect(sql).toMatch(/on conflict \(id\) do nothing/);
    expect(sql).not.toMatch(/private_phone|owner_private_phone|@/);
    expect(sql).toContain("Westlands Rooftop Garden");
    expect(sql).toContain("Tigoni Farm Garden");

    const slugs = sql.match(/'sample-[a-z0-9-]+'/g) ?? [];
    expect(new Set(slugs).size).toBe(32);
    const vendorIds = sql.match(/'00000000-0000-4000-8000-0000000001[0-9]{2}'/g) ?? [];
    expect(new Set(vendorIds).size).toBe(25);
    expect(sql.match(/Sample listing\./g)?.length).toBe(57);

    for (const area of AREAS) expect(sql).toContain(`'${area}'`);
    for (const type of ["garden", "lawn", "backyard", "courtyard"]) {
      expect(sql).toContain(`'${type}'`);
    }
    for (const category of ["sound", "catering", "photo", "tents"]) {
      expect(sql).toContain(`'${category}'`);
    }

    const urls = [...sql.matchAll(/'(\/images\/sample\/[^']+\.webp)'/g)].map((match) => match[1]);
    expect(urls.length).toBeGreaterThan(0);
    for (const url of new Set(urls)) {
      expect(existsSync(new URL(`../../public${url}`, import.meta.url))).toBe(true);
    }
  });
});