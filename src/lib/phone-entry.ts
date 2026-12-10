import { normalizeKenyanPhone } from "@/lib/booking-schema";

export function phoneEntryNote(input: string): { ok: boolean; text: string } {
  const trimmed = input.trim();
  if (trimmed === "") {
    return { ok: false, text: "Use 07xx, 01xx, or 2547xx." };
  }
  const normalised = normalizeKenyanPhone(trimmed);
  if (!normalised) {
    return {
      ok: false,
      text: "Enter a Kenyan mobile: 07xx, 01xx, or 2547xx.",
    };
  }
  return { ok: true, text: `We'll use ${normalised}.` };
}
