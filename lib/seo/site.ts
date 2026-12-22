export const SITE_URL = "https://www.hyrdjobfinder.com";
export const SITE_NAME = "Hyrd Job Finder";

/**
 * Jobs pulled directly from an employer's own ATS board. Aggregator feeds
 * (Remotive etc.) are left out of the sitemap, structured data, landing pages
 * and promo posts because their terms restrict re-listing — Remotive bans
 * submitting its jobs to Google Jobs outright.
 */
const DIRECT_SOURCES = ["greenhouse", "lever", "ashby", "workable", "recruitee"];

export function isDirectSource(source: string) {
  return DIRECT_SOURCES.includes(source.split(":")[0]);
}

export const directSourceWhere = {
  OR: DIRECT_SOURCES.flatMap((s) => [{ source: s }, { source: { startsWith: `${s}:` } }]),
};
