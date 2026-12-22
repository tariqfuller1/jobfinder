import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { getCollectionCounts, MIN_COLLECTION_JOBS } from "@/lib/seo/collections";
import { directSourceWhere, SITE_URL } from "@/lib/seo/site";

// The database isn't available at build time.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [collections, jobs] = await Promise.all([
    getCollectionCounts(),
    prisma.job.findMany({
      where: { AND: [{ isActive: true }, directSourceWhere] },
      select: { id: true, postedAt: true, createdAt: true },
      orderBy: { postedAt: "desc" },
      take: 45_000, // a sitemap file may hold 50,000 URLs
    }),
  ]);

  return [
    { url: `${SITE_URL}/` },
    { url: `${SITE_URL}/jobs` },
    { url: `${SITE_URL}/find` },
    { url: `${SITE_URL}/companies` },
    ...collections.filter((c) => c.count >= MIN_COLLECTION_JOBS).map((c) => ({ url: `${SITE_URL}/find/${c.collection.slug}` })),
    ...jobs.map((j) => ({ url: `${SITE_URL}/jobs/${j.id}`, lastModified: j.postedAt ?? j.createdAt })),
  ];
}
