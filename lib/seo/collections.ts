import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { directSourceWhere } from "@/lib/seo/site";

/** Below this many jobs a page is too thin to index or promote. */
export const MIN_COLLECTION_JOBS = 5;

export type Collection = {
  slug: string;
  /** Reads naturally after a number: "42 remote game developer jobs" */
  noun: string;
  title: string;
  intro: string;
  where: Prisma.JobWhereInput;
};

const titleHas = (...words: string[]): Prisma.JobWhereInput => ({
  OR: words.map((w) => ({ title: { contains: w } })),
});

// SQLite "contains" has no word boundaries, so bare "Unity" would match
// "Community" and "Opportunity".
const unity: Prisma.JobWhereInput = {
  OR: [
    { title: { startsWith: "Unity " } },
    ...["Unity Developer", "Unity Engineer", "Unity Programmer", "Unity3D", "(Unity"].map((w) => ({ title: { contains: w } })),
  ],
};
const unreal = titleHas("Unreal");
const gameDev: Prisma.JobWhereInput = {
  OR: [
    unity,
    unreal,
    titleHas("Game Developer", "Game Engineer", "Game Programmer", "Gameplay", "Game Client", "Game Server", "Engine Programmer", "Graphics Programmer"),
  ],
};
const gameDesign = titleHas("Game Designer", "Game Design", "Level Designer", "Narrative Designer", "Combat Designer", "Quest Designer");
const software = titleHas("Software Engineer", "Software Developer", "Web Developer", "Frontend", "Front-End", "Front End", "Backend", "Back-End", "Full Stack", "Full-Stack", "Fullstack", "Programmer");
const remote: Prisma.JobWhereInput = { workplaceType: "REMOTE" };
const notSenior: Prisma.JobWhereInput = { NOT: titleHas("Senior", "Sr.", "Sr ", "Staff", "Principal", "Lead", "Manager", "Director", "Architect") };
const junior: Prisma.JobWhereInput = {
  AND: [notSenior, { OR: [{ experienceLevel: "ENTRY" }, titleHas("Junior", "Entry Level", "Entry-Level", "New Grad", "Graduate")] }],
};
const internship: Prisma.JobWhereInput = {
  OR: [{ employmentType: "INTERNSHIP" }, { experienceLevel: "INTERN" }],
};

const CITIES = [
  { slug: "austin", name: "Austin" },
  { slug: "seattle", name: "Seattle" },
  { slug: "new-york", name: "New York" },
  { slug: "san-francisco", name: "San Francisco" },
  { slug: "los-angeles", name: "Los Angeles" },
];

export const COLLECTIONS: Collection[] = [
  { slug: "game-developer-jobs", noun: "game developer jobs", title: "Game Developer Jobs", intro: "Gameplay, engine, Unity and Unreal programming roles.", where: gameDev },
  { slug: "remote-game-developer-jobs", noun: "remote game developer jobs", title: "Remote Game Developer Jobs", intro: "Game programming roles listed as remote.", where: { AND: [gameDev, remote] } },
  { slug: "unity-developer-jobs", noun: "Unity developer jobs", title: "Unity Developer Jobs", intro: "Roles with Unity in the job title.", where: unity },
  { slug: "unreal-engine-jobs", noun: "Unreal Engine jobs", title: "Unreal Engine Jobs", intro: "Roles with Unreal in the job title.", where: unreal },
  { slug: "game-design-jobs", noun: "game design jobs", title: "Game Design Jobs", intro: "Game, level, narrative and combat design roles.", where: gameDesign },
  { slug: "game-dev-internships-and-junior-jobs", noun: "junior and intern game jobs", title: "Junior Game Jobs and Internships", intro: "Early-career game development and design roles.", where: { AND: [{ OR: [gameDev, gameDesign] }, { OR: [junior, internship] }] } },
  { slug: "junior-software-developer-jobs", noun: "junior software jobs", title: "Junior Software Developer Jobs", intro: "Entry-level and new-grad software roles.", where: { AND: [software, junior] } },
  { slug: "remote-junior-developer-jobs", noun: "remote junior software jobs", title: "Remote Junior Developer Jobs", intro: "Entry-level software roles listed as remote.", where: { AND: [software, junior, remote] } },
  { slug: "software-engineer-internships", noun: "software internships", title: "Software Engineer Internships", intro: "Software engineering and development internships.", where: { AND: [software, internship] } },
  ...CITIES.map((c) => ({
    slug: `junior-software-jobs-${c.slug}`,
    noun: `junior software jobs in ${c.name}`,
    title: `Junior Software Jobs in ${c.name}`,
    intro: `Entry-level and new-grad software roles in ${c.name}.`,
    where: { AND: [software, junior, { location: { contains: c.name } }] },
  })),
];

export function getCollection(slug: string) {
  return COLLECTIONS.find((c) => c.slug === slug) ?? null;
}

export function collectionWhere(c: Collection): Prisma.JobWhereInput {
  return { AND: [{ isActive: true }, directSourceWhere, c.where] };
}

export async function getCollectionCounts() {
  const counts = await Promise.all(COLLECTIONS.map((c) => prisma.job.count({ where: collectionWhere(c) })));
  return COLLECTIONS.map((collection, i) => ({ collection, count: counts[i] }));
}
