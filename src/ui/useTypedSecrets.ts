import { useEffect } from 'react';
import { useWorkshop } from '@/store/workshop';

/** Words a curious visitor might type at the workshop, and what it says back. */
const SECRETS: Record<string, string> = {
  sudo: '🔒 Nice try. This workshop runs on least privilege.',
  dns: '🧭 It’s always DNS. (Check the desk drawers.)',
  uptime: '⏱️ Up since the coffee was made. No incidents today, apart from the one on the monitoring desk.',
};

/** Listens for typed words outside form fields and shows a toast when one matches. */
export function useTypedSecrets() {
  useEffect(() => {
    let typed = '';
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || el?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key.length !== 1) return;
      typed = (typed + e.key.toLowerCase()).slice(-12);
      const word = Object.keys(SECRETS).find((w) => typed.endsWith(w));
      if (word) {
        useWorkshop.getState().showToast(SECRETS[word]);
        typed = '';
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
