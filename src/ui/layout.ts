/** The station panel sits at the side from this width; below it, it is a bottom sheet. */
export const SIDE_PANEL_MIN_WIDTH = 1024;

/** Screen space (CSS px) the station panel covers, so the camera can frame the station beside it. */
export function panelCover(width: number, height: number) {
  if (width >= SIDE_PANEL_MIN_WIDTH) return { right: 400 + 40 + 16, top: 0, bottom: 0 };
  return { right: 0, top: 64, bottom: Math.round(height * 0.52) + 8 };
}
