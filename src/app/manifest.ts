import type { MetadataRoute } from "next";
import {
  BRAND_CREAM,
  BRAND_GREEN,
  SITE_DESCRIPTION,
  SITE_LOCALE,
  SITE_NAME,
} from "@/lib/brand";
import { MANIFEST_ICONS } from "@/lib/pwa-icons";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: SITE_LOCALE,
    background_color: BRAND_CREAM,
    theme_color: BRAND_GREEN,
    icons: MANIFEST_ICONS,
    shortcuts: [
      { name: "My bookings", url: "/bookings" },
      { name: "Saved spaces", url: "/saved" },
    ],
  };
}
