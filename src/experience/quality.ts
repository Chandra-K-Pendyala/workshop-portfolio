/**
 * Rendering settings. Defaults suit a normal laptop; URL parameters override them for
 * testing (?ao=0, ?tm=neutral, ?dpr=1). The performance monitor can also lower them.
 */
const params = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search);

export type ToneMap = 'agx' | 'neutral' | 'aces';

export const quality = {
  ao: params.get('ao') !== '0',
  toneMap: (params.get('tm') as ToneMap) || 'neutral',
  exposure: Number(params.get('exp') || '1'),
  maxDpr: Number(params.get('dpr') || '2'),
  debug: params.has('debug') || import.meta.env.DEV,
  /** Phones and small tablets start on the lighter settings. */
  low: typeof window !== 'undefined' && (window.matchMedia?.('(max-width: 760px)').matches || params.get('q') === 'low'),
};

/** Six 4096 px atlases take about 0.5 GB of GPU memory, so phones and devices with 4 GB of memory
 *  or less get the 2048 px ones. */
const memory = typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
export const smallAtlases = quality.low || (memory !== undefined && memory <= 4);
