import type { SiteContent } from '@/content/types';

/**
 * Sample content so the public repo builds and runs on its own. Every name, company and project here
 * is made up. Put your real details in content/site.ts (git-ignored, kept in a private repo).
 *
 * Missing data stays explicit: `null` contact fields and `missing` lists render as "not available",
 * never as a guessed link.
 */
const site = {
  person: {
    name: 'Alex Example',
    firstName: 'Alex',
    initials: 'AE',
    role: 'DevOps & Infrastructure Engineer',
    resumeTitle: 'DevOps Engineer',
    location: 'Somewhere',
    headline: 'Reliable by design.',
    intro: 'I build reliable infrastructure, automate complexity, and make software easier to ship.',
  },
  contact: {
    github: 'https://github.com/example',
    linkedin: null,
    email: null,
  },
  resume: null,
  about: {
    heading: 'Beyond the code.',
    lead: "I'm Alex. This is sample content: replace it with your own in content/site.ts.",
    paragraphs: ['Write two short paragraphs about your work and what you are looking for.'],
    journey: {
      text: 'A sentence about how your career has evolved.',
      steps: [{ year: '2024', role: 'DevOps Engineer', org: 'Example Corp' }],
    },
    toolkit: { text: 'The tools you use most days.', groups: [{ label: 'Containers', items: ['Docker', 'Kubernetes'] }] },
    builds: { text: 'What you build outside work.', items: [{ title: 'Sample Project', note: 'One line about it', projectId: 'sample' }] },
    learning: { text: 'How you keep learning.', exploring: ['Something new'] },
  },
  experience: [
    {
      company: 'Example Corp',
      location: 'Somewhere',
      roles: [{ title: 'DevOps Engineer', start: 'Jan 2024', end: 'Present' }],
      highlights: ['A highlight from your résumé goes here.', 'Keep each one short and true.'],
    },
  ],
  education: [
    { credential: 'Bachelor of Science', field: 'Computer Science', school: 'Example University', location: 'Somewhere', start: 'Sep 2018', end: 'May 2022' },
  ],
  skills: [
    { group: 'Cloud', items: ['AWS'] },
    { group: 'Containers', items: ['Docker', 'Kubernetes'] },
  ],
  certifications: [{ name: 'An example certification', issuer: 'An example issuer' }],
  interests: ['Homelabs', 'Automation'],
  resumeSummary: 'A short summary for the printable résumé.',
  caseStudies: [
    {
      id: 'sample-case-study',
      result: 'A real result',
      title: 'A production case study',
      context: 'Production · Example Corp',
      summary: 'One sentence about the work and its result.',
      problem: 'The problem, in one sentence.',
      action: 'What you did about it, in one or two sentences.',
      tags: ['Terraform'],
    },
  ],
  projects: [
    {
      id: 'sample',
      title: 'Sample Project',
      icon: 'homelab',
      featured: true,
      kind: 'Personal project',
      status: 'Sample',
      summary: 'Replace with one of your projects.',
      problem: 'What problem it solves.',
      approach: 'How it solves it.',
      architecture: ['A component', 'Another component'],
      technologies: ['TypeScript'],
      result: 'What happened, honestly.',
      missing: ['Repository link'],
    },
  ],
} satisfies SiteContent;

export default site;
