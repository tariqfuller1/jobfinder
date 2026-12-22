import Link from "next/link";
import type { Metadata } from "next";
import { cache } from "react";
import { formatDistanceToNow } from "date-fns";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { COLLECTIONS, collectionWhere, getCollection, MIN_COLLECTION_JOBS } from "@/lib/seo/collections";

type Props = { params: Promise<{ slug: string }> };

const loadCollection = cache(async (slug: string) => {
  const collection = getCollection(slug);
  if (!collection) return null;
  const where = collectionWhere(collection);
  const [count, jobs] = await Promise.all([
    prisma.job.count({ where }),
    prisma.job.findMany({
      where,
      orderBy: { postedAt: { sort: "desc", nulls: "last" } },
      take: 50,
      select: { id: true, title: true, company: true, location: true, postedAt: true },
    }),
  ]);
  return { collection, count, jobs };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await loadCollection((await params).slug);
  if (!data) return {};
  const { collection, count } = data;
  const description = `${count.toLocaleString("en-US")} ${collection.noun} open now. ${collection.intro} Pulled directly from company job boards.`;
  return {
    title: collection.title,
    description,
    alternates: { canonical: `/find/${collection.slug}` },
    openGraph: { title: collection.title, description, url: `/find/${collection.slug}` },
    ...(count < MIN_COLLECTION_JOBS ? { robots: { index: false } } : {}),
  };
}

export default async function CollectionPage({ params }: Props) {
  const [data, user] = await Promise.all([loadCollection((await params).slug), getCurrentUser()]);
  if (!data) notFound();
  const { collection, count, jobs } = data;

  return (
    <div className="stack page-stack-lg" style={{ padding: "28px 0 44px" }}>
      <section className="card hero-card stack compact-stack">
        <div className="eyebrow">{count.toLocaleString("en-US")} open now</div>
        <h1 className="section-title">{collection.title}</h1>
        <p className="muted hero-lead">{collection.intro} Pulled directly from company job boards.</p>
        <div className="actions">
          {!user && <Link className="button" href="/register">Create a free account</Link>}
          <Link className="button secondary" href="/jobs">Search all jobs</Link>
        </div>
      </section>

      <section className="stack">
        {jobs.length === 0 && <p className="muted">Nothing open in this category right now.</p>}
        {jobs.map((job) => (
          <article key={job.id} className="card stack compact-stack">
            <h2 style={{ fontSize: 16, margin: 0 }}><Link href={`/jobs/${job.id}`}>{job.title}</Link></h2>
            <p className="muted" style={{ margin: 0 }}>
              {[job.company, job.location, job.postedAt && `Posted ${formatDistanceToNow(job.postedAt, { addSuffix: true })}`].filter(Boolean).join(" • ")}
            </p>
          </article>
        ))}
        {count > jobs.length && <p className="muted">Showing the {jobs.length} most recent.</p>}
      </section>

      <nav className="card stack compact-stack" aria-label="More categories">
        <strong>More categories</strong>
        <div className="actions">
          {COLLECTIONS.filter((c) => c.slug !== collection.slug).map((c) => (
            <Link key={c.slug} href={`/find/${c.slug}`} className="feature-pill">{c.title}</Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
