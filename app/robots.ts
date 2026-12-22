import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/", "/admin", "/dashboard", "/profile", "/tracker", "/recommended", "/auto-apply",
        "/app-questions", "/ats-check", "/cover-letters", "/outreach", "/resume-feedback", "/resume-rewrite",
        "/reset-password",
        // Each company page view scrapes a website and calls Groq — crawlers would burn the quota.
        "/companies/",
        // Endless filter combinations.
        "/jobs?", "/companies?",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
