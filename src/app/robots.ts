import type { MetadataRoute } from "next";
import { robotsRules } from "@/lib/robots-policy";
import { getSiteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: robotsRules(process.env.VERCEL_ENV),
    sitemap: new URL("/sitemap.xml", getSiteUrl()).href,
  };
}
