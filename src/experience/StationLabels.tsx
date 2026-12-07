import { Html } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { content } from '@/content';
import { useWorkshop } from '@/store/workshop';
import hotspots from './model/hotspots.json';
import { STATION_ICONS } from './stations/icons';
import { STATIONS } from './stations/registry';

/** Small pills above each station; they fade in after the intro and pulse gently. */
export function StationLabels() {
  const phase = useWorkshop((s) => s.phase);
  const focused = useWorkshop((s) => s.focused);
  const hovered = useWorkshop((s) => s.hovered);
  const focus = useWorkshop((s) => s.focus);
  const exploring = useWorkshop((s) => s.exploring);
  const small = useThree((s) => s.size.width < 760);
  // On phones the labels would cover the hero; they appear once the visitor starts exploring.
  if (phase !== 'ready' || (small && !exploring)) return null;
  return (
    <>
      {STATIONS.map((s, i) => {
        const Icon = STATION_ICONS[s.icon];
        const hidden = focused !== null;
        return (
          <Html key={s.id} position={s.anchor} center zIndexRange={[20, 10]} style={{ pointerEvents: hidden ? 'none' : 'auto' }}>
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              className={`station-label${hovered === s.id ? ' is-hover' : ''}${hidden ? ' is-hidden' : ''}`}
              style={{ animationDelay: `${i * 70}ms` }}
              onClick={() => focus(s.id)}
            >
              <span className="station-label__icon">
                <Icon size={13} strokeWidth={2.2} />
              </span>
              {s.name}
            </button>
          </Html>
        );
      })}
    </>
  );
}

/** Name tags over the prototypes on the bench while it is in view; each opens that project's story. */
export function ProjectLabels() {
  const focused = useWorkshop((s) => s.focused);
  const open = useWorkshop((s) => s.project);
  const openProject = useWorkshop((s) => s.openProject);
  const small = useThree((s) => s.size.width < 760);
  // On phones the tags would crowd each other; the panel lists the projects instead.
  if (focused !== 'projects' || open || small) return null;
  return (
    <>
      {content.projects.map((p, i) => {
        const h = hotspots[p.object];
        if (!h) return null;
        const lift = h.r * 0.6 + (i % 2 ? 0.15 : 0.04);
        return (
          <Html key={p.id} position={[h.at[0], h.at[1] + lift, h.at[2]]} center zIndexRange={[20, 10]}>
            <button
              type="button"
              className="station-label project-label"
              style={{ animationDelay: `${300 + i * 90}ms` }}
              onClick={() => openProject(p.id)}
            >
              {p.title}
            </button>
          </Html>
        );
      })}
    </>
  );
}
