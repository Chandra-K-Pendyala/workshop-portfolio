import { content } from '@/content';
import { terminalRun } from './screenState';

/** Commands the big desk monitor can run, from the panel buttons or by clicking the screen itself. */
export const COMMANDS: { cmd: string; out: () => { text: string; color?: string }[] }[] = [
  { cmd: 'whoami', out: () => [{ text: content.person.title }] },
  {
    cmd: 'cat skills.txt',
    out: () => content.skills.slice(0, 4).map((g) => ({ text: `${g.group}: ${g.items.slice(0, 4).join(', ')}` })),
  },
  { cmd: 'ls projects/', out: () => [{ text: content.projects.map((p) => p.title.toLowerCase().replace(/\s+/g, '-')).join('  ') }] },
  { cmd: 'ping contact', out: () => [{ text: 'reply from the Contact Corner: open the radio to say hello', color: '#ffd59e' }] },
];

let next = 0;

export function runCommand(index: number) {
  const c = COMMANDS[index % COMMANDS.length];
  next = (index + 1) % COMMANDS.length;
  terminalRun(c.cmd, c.out());
  return c.cmd;
}

/** Clicking the monitor types the next command in the list. */
export function runNextCommand() {
  return runCommand(next);
}
