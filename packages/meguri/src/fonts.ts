import type { DiagramWords } from './words';

/** Those that most computers have. Where one is missing, another takes its place. */
const FONTS = [
  'Helvetica',
  'Arial',
  'Verdana',
  'Georgia',
  'Times New Roman',
  'Courier New',
  'Comic Sans MS',
];

/** The fonts to choose from, with their names. */
export const fontsIn = ({ fonts }: DiagramWords): (readonly [string, string])[] => [
  ...FONTS.map((family) => [family, family] as const),
  ['serif', fonts.serif],
  ['monospace', fonts.monospace],
];
