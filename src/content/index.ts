import site from '@content/site';
import type { SiteContent } from './types';

export const content: SiteContent = site;

// Case studies and projects share /work/<id>/: a repeated id would hide a page, so stop the build.
const ids = [...content.projects.map((p) => p.id), ...content.caseStudies.map((c) => c.id)];
const repeated = ids.filter((id, i) => ids.indexOf(id) !== i);
if (repeated.length) throw new Error(`Project and case study ids must be unique (/work/<id>/): ${repeated.join(', ')}`);
export type { SiteContent } from './types';
