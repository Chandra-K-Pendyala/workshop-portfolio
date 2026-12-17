import { Volume2, VolumeX } from 'lucide-react';
import { play } from '@/audio/sound';
import { usePrefs } from '@/prefs';

/** Sound is off by default; turning it on plays one confirmation tone (a user gesture, so no autoplay). */
export function SoundToggle({ label = false }: { label?: boolean }) {
  const sound = usePrefs((s) => s.sound);
  const setSound = usePrefs((s) => s.setSound);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={sound}
      className="sound-toggle"
      onClick={() => {
        setSound(!sound);
        if (!sound) play('tap', true);
      }}
    >
      {sound ? <Volume2 size={22} aria-hidden="true" /> : <VolumeX size={22} aria-hidden="true" />}
      <span className={label ? undefined : 'sr-only'}>Sound</span>
      <span className="switch" aria-hidden="true" />
    </button>
  );
}
