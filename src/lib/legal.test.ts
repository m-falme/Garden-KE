import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LEGAL_FIELDS,
  LEGAL_LAST_UPDATED,
  formatLegalUpdated,
  legalPlaceholder,
  readLegalIdentity,
} from "@/lib/legal";

const FILLED = {
  LEGAL_ENTITY_NAME: "  Example Gardens Ltd  ",
  LEGAL_CONTACT_EMAIL: "hello@example.com",
  LEGAL_PHYSICAL_ADDRESS: "First line\nNairobi",
  LEGAL_DATA_PROTECTION_CONTACT: "privacy@example.com",
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("legal business details", () => {
  it("formats the single last-updated date", () => {
    expect(LEGAL_LAST_UPDATED).toBe("2026-12-10");
    expect(formatLegalUpdated()).toBe("10 December 2026");
  });

  it("returns trimmed values and does not warn when every detail is set", () => {
    const warn = vi.fn();
    const identity = readLegalIdentity(FILLED, "production", warn);

    expect(warn).not.toHaveBeenCalled();
    expect(identity.hasMissing).toBe(false);
    expect(identity.fields.legalEntityName.value).toBe("Example Gardens Ltd");
    expect(identity.fields.physicalAddress.value).toBe("First line\nNairobi");
    expect(identity.fields.contactEmail.missing).toBe(false);
  });

  it("warns and shows a visible placeholder outside production", () => {
    const warn = vi.fn();
    const identity = readLegalIdentity(
      { LEGAL_CONTACT_EMAIL: "hello@example.com" },
      "development",
      warn,
    );

    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]?.[0]).toContain("LEGAL_ENTITY_NAME");
    expect(warn.mock.calls[0]?.[0]).toContain("LEGAL_PHYSICAL_ADDRESS");
    expect(warn.mock.calls[0]?.[0]).toContain("LEGAL_DATA_PROTECTION_CONTACT");
    expect(warn.mock.calls[0]?.[0]).not.toContain("LEGAL_CONTACT_EMAIL is");

    expect(identity.hasMissing).toBe(true);
    expect(identity.fields.legalEntityName.missing).toBe(true);
    expect(identity.fields.legalEntityName.value).toBe(
      legalPlaceholder(LEGAL_FIELDS.legalEntityName),
    );
    expect(identity.fields.legalEntityName.value).toBe("[LEGAL_ENTITY_NAME not set]");
    expect(identity.fields.contactEmail.value).toBe("hello@example.com");
  });

  it("treats blank values as missing", () => {
    const warn = vi.fn();
    const identity = readLegalIdentity(
      { ...FILLED, LEGAL_PHYSICAL_ADDRESS: "   " },
      "test",
      warn,
    );

    expect(identity.fields.physicalAddress.missing).toBe(true);
    expect(identity.fields.physicalAddress.value).toBe(
      "[LEGAL_PHYSICAL_ADDRESS not set]",
    );
    expect(warn).toHaveBeenCalledOnce();
  });

  it("throws in production when any detail is missing", () => {
    const warn = vi.fn();

    expect(() => readLegalIdentity({}, "production", warn)).toThrow(
      /LEGAL_ENTITY_NAME[\s\S]*LEGAL_CONTACT_EMAIL[\s\S]*LEGAL_PHYSICAL_ADDRESS[\s\S]*LEGAL_DATA_PROTECTION_CONTACT/,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it("throws in production even when some details are set", () => {
    expect(() =>
      readLegalIdentity(
        { LEGAL_ENTITY_NAME: "Example Gardens Ltd" },
        "production",
      ),
    ).toThrow(/Missing: LEGAL_CONTACT_EMAIL, LEGAL_PHYSICAL_ADDRESS, LEGAL_DATA_PROTECTION_CONTACT/);
  });
});
