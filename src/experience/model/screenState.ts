/** What the live screens show. Kept free of three.js, because the panels write here too. */
export interface TerminalLine {
  text: string;
  color?: string;
}

/** Shared state the screens read; the stations' simulations write to it. */
export const screenState = {
  /** Extra lines typed into the main terminal by the visitor. */
  terminal: [] as TerminalLine[],
  /** Lines dropped from the start of `terminal`, so the typewriter keeps its place. */
  dropped: 0,
  /** 0..1 incident severity for the monitoring screens (fictional demo). */
  incident: 0,
  /** Lines in the log viewer. */
  logs: [] as { level: 'ok' | 'warn' | 'err'; text: string }[],
};

/** Type a command into the main terminal (the desk's monitor responds to visitors). */
export function terminalRun(command: string, output: TerminalLine[]) {
  screenState.terminal.push({ text: `$ ${command}`, color: '#a8e6d6' }, ...output);
  const extra = screenState.terminal.length - 40;
  if (extra > 0) {
    screenState.terminal.splice(0, extra);
    screenState.dropped += extra;
  }
}
