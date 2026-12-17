/**
 * The shape of the portfolio's personal content: the single source of truth for every page.
 *
 * The real values live in `content/site.ts` (a private repo cloned into this folder).
 * `content.example/site.ts` is a sample, so the public repo builds and runs on its own.
 *
 * Missing data is explicit: a contact field set to `null`, or a project's `missing` list, renders
 * as "not available yet" (never as a guessed address or a placeholder link).
 */
export interface SiteContent {
  person: Person;
  contact: Contact;
  /** A real résumé PDF. Leave it null if there is none: the button then opens the printable page. */
  resume: { url: string; label?: string } | null;
  about: About;
  experience: Job[];
  /** Newest first. */
  education: Education[];
  skills: { group: string; items: string[] }[];
  certifications: Certification[];
  /** Personal projects: the featured ones appear on the home page, all of them on Work. */
  projects: Project[];
  /** Production work, results first, from the résumé only. No employer internals. */
  caseStudies: CaseStudy[];
  /** More production work, shown as a compact list under the case studies. Newest role first. */
  moreWork?: WorkItem[];
  /** Headline figures under the home hero, each linked to its case study. */
  impact?: ImpactStat[];
  /** How I work: short principles, each with a real example where there is one. */
  principles?: Principle[];
  /** Summary paragraph for the printable résumé. */
  resumeSummary: string;
  interests: string[];
}

export interface Person {
  name: string;
  firstName: string;
  /** Two letters for the monogram. */
  initials: string;
  /** The role line above the headline. */
  role: string;
  /** The title line on the printable résumé. */
  resumeTitle: string;
  location: string;
  headline: string;
  intro: string;
  /** Optional "open to" line. */
  availability?: string;
}

export interface Contact {
  github: string | null;
  linkedin: string | null;
  /** Stored in two parts and joined in the browser, so simple scrapers miss it. */
  email: { user: string; domain: string } | null;
}

export interface About {
  heading: string;
  lead: string;
  paragraphs: string[];
  journey: { text: string; steps: { year: string; role: string; org: string }[] };
  toolkit: { text: string; groups: { label: string; items: string[] }[] };
  builds: { text: string; items: { title: string; note: string; projectId?: string }[] };
  learning: { text: string; exploring: string[] };
}

export interface Job {
  company: string;
  location?: string;
  client?: string;
  /** Newest first; a promotion is two roles at one company. */
  roles: { title: string; start: string; end: string }[];
  highlights: string[];
}

export interface Education {
  /** For example "Postgraduate Diploma" or "Bachelor’s Degree". */
  credential: string;
  field: string;
  school: string;
  location?: string;
  start: string;
  end: string;
}

export interface Certification {
  name: string;
  issuer: string;
  short?: string;
  earned?: string;
}

export type ProjectIcon = 'srank' | 'haproxy' | 'homelab' | 'memento' | 'ambient';

export interface Project {
  /** Also the URL: /work/<id>/ */
  id: string;
  title: string;
  icon: ProjectIcon;
  featured?: boolean;
  /** Listed on the printable résumé (default true). */
  onResume?: boolean;
  /** What it is: "Personal project", "Lab environment"… */
  kind: string;
  /** A short, honest status badge. */
  status: string;
  summary: string;
  problem: string;
  approach: string;
  architecture: string[];
  technologies: string[];
  /** Result or current status, in plain words. No invented metrics. */
  result: string;
  /** Verified links only. */
  links?: { label: string; url: string }[];
  /** `phone`: a phone screenshot (390 × 844 points), shown in a phone-shaped tile. */
  images?: { src: string; alt: string; phone?: boolean }[];
  /** One line under the screenshots heading, for example where their data comes from. */
  imagesNote?: string;
  /** What is not available yet (shown as such, and listed at handoff). */
  missing?: string[];
}

/** A smaller piece of production work: what I did, in a sentence or two. No invented metrics. */
export interface WorkItem {
  id: string;
  title: string;
  /** Where it happened, for example "Current role" or a past employer. */
  context: string;
  summary: string;
  tags: string[];
  /** Only for unfinished work, for example "In progress". */
  status?: string;
}

/** A production case study, results first, from the résumé only: no employer internals, no invented figures. */
export interface CaseStudy {
  /** Also the URL: /work/<id>/ (must not match a project id). */
  id: string;
  /** The headline result, for example "17,000+ domains". */
  result: string;
  title: string;
  /** Where it happened, for example "Production · current role". */
  context: string;
  /** One sentence for cards and the page description. */
  summary: string;
  problem: string;
  /** What I did, in one or two sentences (the card). */
  action: string;
  tags: string[];
  /** Also shown on the home page. */
  featured?: boolean;
  /** The detail page shows only what is verified: a missing part is left out, never filled in. */
  role?: string;
  approach?: string[];
  validation?: string[];
  outcome?: string[];
}

/** A headline figure under the home hero, linked to its evidence. */
export interface ImpactStat {
  value: string;
  label: string;
  /** What it covers or how it is counted. */
  detail: string;
  /** A page on this site, for example "/work/cloud-cost/". */
  to?: string;
}

/** One engineering principle, tied to real work where possible. */
export interface Principle {
  title: string;
  text: string;
  example?: { label: string; to: string };
}
