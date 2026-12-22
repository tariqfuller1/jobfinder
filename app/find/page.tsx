import Link from "next/link";
import type { Metadata } from "next";
import { getCollectionCounts, MIN_COLLECTION_JOBS } from "@/lib/seo/collections";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Game and Junior Developer Jobs by Category",
  description: "Browse live game developer, Unity, Unreal, junior software and internship listings by category.",
  alternates: { canonical: "/find" },
};

export default async function FindIndex() {
  const collections = (await getCollectionCounts()).filter((c) => c.count >= MIN_COLLECTION_JOBS);
  return (
    <div className="stack page-stack-lg" style={{ padding: "28px 0 44px" }}>
      <h1 className="section-title">Browse jobs by category</h1>
      <div className="grid-3">
        {collections.map(({ collection, count }) => (
          <Link key={collection.slug} href={`/find/${collection.slug}`} className="card stack compact-stack">
            <strong>{collection.title}</strong>
            <span className="muted">{count.toLocaleString("en-US")} open now</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
