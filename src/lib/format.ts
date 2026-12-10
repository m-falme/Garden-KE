import { ADDON_LABELS } from "@/lib/pricing";
import type { Database } from "@/types/database";

type VendorCategory = Database["public"]["Enums"]["vendor_category"];
type FulfillmentType = Database["public"]["Enums"]["fulfillment_type"];

export function formatEventDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-KE", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatDateTime(isoTimestamp: string): string {
  return new Date(isoTimestamp).toLocaleString("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Nairobi",
  });
}

export function paymentReferenceLabel(reference: string | null): string {
  if (reference === null || reference.trim() === "") return "None";
  if (reference.startsWith("SIM-")) {
    return `${reference} (simulated test payment)`;
  }
  return reference;
}

export function dispatchChannelLabel(
  channel: "simulated_whatsapp" | "simulated_sms",
): string {
  return channel === "simulated_whatsapp"
    ? "Simulated WhatsApp, not sent"
    : "Simulated SMS, not sent";
}

export function categoryLabel(category: VendorCategory): string {
  return category === "tents" ? "Tents" : ADDON_LABELS[category];
}

export const FULFILLMENT_LABELS: Record<FulfillmentType, string> = {
  venue_included: "Venue",
  platform_vendor: "Our crew",
  bring_your_own: "Client's own vendor",
};

export function clientAddonLabel(addon: {
  fulfillment_type: FulfillmentType;
  vendors: { name: string } | null;
}): string {
  switch (addon.fulfillment_type) {
    case "platform_vendor":
      return addon.vendors?.name ?? "Our crew";
    case "venue_included":
      return "Venue chefs";
    case "bring_your_own":
      return "Your own vendor";
  }
}