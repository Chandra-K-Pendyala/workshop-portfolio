/**
 * The workshop palette: muted pastels and warm woods, taken from the approved reference.
 * Every material in the scene picks from here so the room reads as one handmade set.
 */
export const palette = {
  // Room
  wall: '#f4edef',
  wallEdge: '#fbf8f8',
  skirting: '#efe7ec',
  woodLight: '#dcae80',
  wood: '#c9905f',
  woodDark: '#a8714b',
  woodDeep: '#8b5b3b',
  plankA: '#b47b53',
  plankB: '#a66f49',
  plankC: '#bf885b',
  plankD: '#9c6744',
  base: '#f5f1f3',

  // Furniture and fabric
  white: '#f5f1f3',
  offWhite: '#ebe4e9',
  cream: '#f5e8d0',
  knit: '#efe0c2',
  lilac: '#c8b3dc',
  lilacDeep: '#aa8fc7',
  lilacPale: '#e2d6ee',
  lavender: '#b9a6d8',
  pink: '#efb1cc',
  pinkDeep: '#df91b4',
  blush: '#f6d2de',
  peach: '#f4b98f',
  peachPale: '#f8d6ba',
  apricot: '#eea47c',
  butter: '#f3da9a',
  sage: '#abc8a2',
  sageDeep: '#86ae87',
  mint: '#c3e2d2',
  softBlue: '#abc5e7',
  blueDeep: '#8ba9d9',
  sky: '#d3e3f6',

  // Plants and pots
  leaf: '#62a06e',
  leafLight: '#83bb8b',
  leafDark: '#4b855b',
  leafYoung: '#9dcc8f',
  terracotta: '#cc7559',
  terracottaDark: '#b15f48',
  soil: '#6e4b3a',

  // Tech
  ink: '#3e3551',
  screen: '#2b2940',
  bezel: '#4a4459',
  metal: '#e8e2ed',
  steel: '#bfb7c9',
  rubber: '#5c5368',
  belt: '#6d6379',

  // Light colours
  glowWarm: '#ffdcaa',
  glowLamp: '#ffc98c',
  ledGreen: '#8fe6a8',
  ledAmber: '#ffd47f',
  ledRose: '#ff9fb6',
  ledBlue: '#9fcbff',
  ledViolet: '#c9a6ff',
} as const;

export type PaletteColor = keyof typeof palette;
