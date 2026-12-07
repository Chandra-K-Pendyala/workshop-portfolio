import type { SiteContent } from '@/content/types';

/**
 * Sample content so the public repo builds and runs on its own. Every name, company and project here
 * is made up. Put your real details in content/site.ts (git-ignored, kept in a private repo).
 */
const site = {
  person: {
    name: 'Alex Example',
    firstName: 'Alex',
    title: 'Cloud Engineer | DevOps Engineer',
    focus: 'Cloud Engineering • Infrastructure • Automation',
    welcome: 'Welcome to my engineering workshop.',
    intro: "Hi, I'm Alex. I build, automate, and keep infrastructure running. Welcome to my little engineering workshop.",
  },
  contact: {
    github: 'https://github.com/example',
  },
  about: {
    paragraphs: [
      "Hi, I'm Alex. I build, automate, and keep infrastructure running.",
      'This is sample content: replace it with your own in content/site.ts.',
    ],
    focusAreas: ['Cloud architecture', 'Automation', 'Kubernetes', 'CI/CD', 'Observability'],
  },
  experience: [
    {
      company: 'Example Corp',
      location: 'Somewhere',
      roles: [{ title: 'DevOps Engineer', start: 'Jan 2024', end: 'Present' }],
      highlights: ['A highlight from your résumé goes here.', 'Keep each one short and true.'],
    },
  ],
  skills: [
    { group: 'Cloud', items: ['AWS'] },
    { group: 'Containers', items: ['Docker', 'Kubernetes'] },
  ],
  certifications: [{ name: 'An example certification', issuer: 'An example issuer' }],
  interests: ['Homelabs', 'Automation'],
  projects: [
    {
      id: 'sample',
      title: 'Sample Project',
      tagline: 'Replace with one of your projects',
      object: 'tv',
      overview: 'Describe what the project does in a sentence or two.',
      technologies: ['TypeScript'],
    },
  ],
  homelab: {
    intro: 'Describe what you self-host.',
    services: [{ device: 'docker', name: 'Docker host', role: 'Containers for your self-hosted apps.' }],
    note: 'The rack is a miniature: the status lights are a demo, not live data.',
  },
} satisfies SiteContent;

export default site;
