import { isDirectSource } from "@/lib/seo/site";

const US_STATES = new Set("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" "));

// State codes that are also country codes ("Berlin, DE", "Bengaluru, IN").
// These need a US marker or a well-known city before we call them American.
const AMBIGUOUS = new Set("AL AR AZ CA CO DE GA ID IL IN KY LA MA MD ME MN MO MS MT NC NE PA SC SD TN VA".split(" "));
const US_CITIES = new Set([
  "san francisco", "los angeles", "san diego", "san jose", "palo alto", "mountain view", "sunnyvale", "santa clara", "san mateo",
  "redwood city", "menlo park", "santa monica", "irvine", "oakland", "culver city", "burbank", "boston", "cambridge", "chicago", "denver", "boulder",
  "atlanta", "phoenix", "philadelphia", "pittsburgh", "indianapolis", "baltimore", "minneapolis", "nashville", "arlington",
  "mclean", "reston", "raleigh", "durham", "charlotte", "st. louis", "kansas city",
]);

const COUNTRIES: Record<string, string> = {
  "united states": "US", "united states of america": "US", usa: "US", us: "US", "u.s.": "US",
  "united kingdom": "GB", uk: "GB", england: "GB", scotland: "GB", canada: "CA", germany: "DE", france: "FR", spain: "ES",
  italy: "IT", netherlands: "NL", "the netherlands": "NL", poland: "PL", portugal: "PT", ireland: "IE", sweden: "SE", norway: "NO",
  denmark: "DK", finland: "FI", switzerland: "CH", austria: "AT", belgium: "BE", romania: "RO", india: "IN", japan: "JP",
  singapore: "SG", australia: "AU", "new zealand": "NZ", brazil: "BR", mexico: "MX", argentina: "AR", colombia: "CO",
  israel: "IL", "south korea": "KR", philippines: "PH", "czech republic": "CZ", czechia: "CZ", hungary: "HU", ukraine: "UA", turkey: "TR",
};

export type ParsedLocation = { country: string; region?: string; city?: string };

/** Returns null whenever the country isn't clear — no markup beats wrong markup. */
export function parseLocation(raw: string | null | undefined): ParsedLocation | null {
  if (!raw || /[;|/]|\bor\b|\band\b/i.test(raw)) return null;
  const parts = raw
    .replace(/\b(fully\s+)?remote\b|\bhybrid\b|\bon-?site\b/gi, "")
    .split(/,|\s[-–—]\s|[()]/)
    .map((p) => p.replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, ""))
    .filter(Boolean);
  if (!parts.length || parts.length > 3) return null;

  const last = parts[parts.length - 1];
  const country = COUNTRIES[last.toLowerCase()];
  if (country) {
    const region = parts.length === 3 ? parts[1] : undefined;
    return { country, region, city: parts.length > 1 ? parts[0] : undefined };
  }
  if (parts.length === 2 && US_STATES.has(last)) {
    if (AMBIGUOUS.has(last) && !US_CITIES.has(parts[0].toLowerCase())) return null;
    return { country: "US", region: last, city: parts[0] };
  }
  return null;
}

type JobForMarkup = {
  id: string;
  source: string;
  title: string;
  company: string;
  location: string | null;
  workplaceType: string;
  employmentType: string;
  isActive: boolean;
  postedAt: Date | null;
};

const EMPLOYMENT: Record<string, string> = {
  FULL_TIME: "FULL_TIME", PART_TIME: "PART_TIME", INTERNSHIP: "INTERN", CONTRACT: "CONTRACTOR", TEMPORARY: "TEMPORARY",
};

/**
 * schema.org JobPosting for Google's job search. Salary is deliberately left
 * out: ours is an estimate, and Google expects the employer's figure.
 */
export function buildJobPosting(job: JobForMarkup, description: string | null) {
  if (!job.isActive || !job.postedAt || !isDirectSource(job.source)) return null;
  if (!description || description.length < 200) return null;
  const loc = parseLocation(job.location);
  if (!loc) return null;

  const remote = job.workplaceType === "REMOTE";
  return {
    "@context": "https://schema.org/",
    "@type": "JobPosting",
    title: job.title,
    description,
    datePosted: job.postedAt.toISOString().slice(0, 10),
    hiringOrganization: { "@type": "Organization", name: job.company },
    identifier: { "@type": "PropertyValue", name: job.company, value: job.id },
    directApply: false,
    ...(EMPLOYMENT[job.employmentType] ? { employmentType: EMPLOYMENT[job.employmentType] } : {}),
    ...(remote
      ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: loc.country } }
      : {
          jobLocation: {
            "@type": "Place",
            address: {
              "@type": "PostalAddress",
              ...(loc.city ? { addressLocality: loc.city } : {}),
              ...(loc.region ? { addressRegion: loc.region } : {}),
              addressCountry: loc.country,
            },
          },
        }),
  };
}

/** JSON for a <script> tag; escapes "<" so a description can't close the tag. */
export function jsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
