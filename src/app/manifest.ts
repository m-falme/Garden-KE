import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bustani",
    short_name: "Bustani",
    description:
      "Find private gardens, lawns and backyards for your next outdoor event in Kenya.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "en-KE",
    background_color: "#faf6ec",
    theme_color: "#1f5b40",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/maskable",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "My bookings", url: "/bookings" },
      { name: "Saved spaces", url: "/saved" },
    ],
  };
}