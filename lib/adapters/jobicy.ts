import { inferEmploymentType, inferExperienceLevel, inferWorkplaceType, parseTags, stripHtml } from "@/lib/normalize";
import type { NormalizedJob } from "@/types/jobs";

const BASE_URL = "https://jobicy.com/api/v2/remote-jobs";

// Jobicy returns at most 100 jobs per request, and many data and DevOps jobs
// are only listed under their own category.
const INDUSTRIES = ["engineering", "data-science", "devops-sysadmin"];

type JobicyJob = {
  id: number;
  url: string;
  jobTitle: string;
  companyName: string;
  jobIndustry?: string[];
  jobType?: string;
  jobGeo?: string;
  jobLevel?: string;
  jobDescription?: string;
  pubDate?: string;
};

type JobicyResponse = {
  jobs?: JobicyJob[];
};

async function fetchIndustry(industry: string): Promise<JobicyJob[]> {
  const response = await fetch(`${BASE_URL}?count=100&industry=${industry}`, {
    headers: { "User-Agent": "JobFinder/1.0", Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    throw new Error(`Jobicy fetch failed for ${industry}: ${response.status}`);
  }

  const data = (await response.json()) as JobicyResponse;
  return data.jobs ?? [];
}

export async function fetchJobicyJobs(): Promise<NormalizedJob[]> {
  const byId = new Map<number, JobicyJob>();
  const failures: unknown[] = [];

  // One at a time, to go easy on a free feed.
  for (const industry of INDUSTRIES) {
    try {
      for (const job of await fetchIndustry(industry)) byId.set(job.id, job);
    } catch (error) {
      // If one category fails, keep the others.
      failures.push(error);
    }
  }

  // Report the source as failed when no category could be read.
  if (failures.length === INDUSTRIES.length) throw failures[0];

  const jobs = [...byId.values()];

  return jobs.map((job) => {
    const location =
      job.jobGeo && !/worldwide|anywhere/i.test(job.jobGeo) ? job.jobGeo : null;
    return {
      externalId: String(job.id),
      source: "jobicy",
      sourceUrl: job.url,
      applyUrl: job.url,
      title: job.jobTitle,
      company: job.companyName,
      location,
      workplaceType: inferWorkplaceType(`remote ${job.jobGeo ?? ""}`),
      employmentType: inferEmploymentType(job.jobType ?? ""),
      experienceLevel: inferExperienceLevel(`${job.jobTitle} ${job.jobLevel ?? ""}`),
      descriptionHtml: job.jobDescription ?? null,
      descriptionText: stripHtml(job.jobDescription),
      postedAt: job.pubDate ? new Date(job.pubDate) : null,
      tags: parseTags(...(job.jobIndustry ?? []), job.jobType ?? ""),
    } satisfies NormalizedJob;
  });
}
