import { normalizeKenyanPhone } from "@/lib/booking-schema";

/** 2547XXXXXXXX or 2541XXXXXXXX. Null when the number is not a Kenyan mobile. */
export function toDarajaParty(input: string): string | null {
  const normalised = normalizeKenyanPhone(input);
  if (!normalised) return null;
  const party = normalised.slice(1);
  return /^254[17]\d{8}$/.test(party) ? party : null;
}

export function isCheckoutRequestId(value: string | null | undefined): boolean {
  if (!value) return false;
  if (
    value.startsWith("SIM-") ||
    value.startsWith("pushing:") ||
    value.startsWith("claim:")
  ) {
    return false;
  }
  return /^[A-Za-z0-9_-]{10,80}$/.test(value);
}

/** AccountReference is alphanumeric and at most 12 characters. */
export function darajaAccountReference(reference: string): string {
  const cleaned = reference.replace(/[^A-Za-z0-9]/g, "").slice(0, 12);
  return cleaned.length > 0 ? cleaned : "Bustani";
}
