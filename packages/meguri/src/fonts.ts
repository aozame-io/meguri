import type { Editor } from '@meguri-dev/core';
import { localFonts } from '@meguri-dev/core/internal';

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
/** For Japanese: of Google, macOS and Windows. */
const JAPANESE = ['Noto Sans JP', 'Noto Serif JP', 'Hiragino Sans', 'Yu Gothic', 'Meiryo'];

/** The fonts to choose from, with their names: those in the drawing first, then the usual ones, then all others of the computer. */
export const fontsFor = (
  { fonts }: DiagramWords,
  diagram: ReturnType<Editor['diagram']>,
  now?: string,
): (readonly [string, string])[] => {
  const own = (diagram.fonts ?? []).map(({ family }) => family);
  const usual = usualFonts(fonts);
  const all = [now ?? '', ...own]
    .filter((family) => family !== '' && !usual.some(([one]) => one === family))
    .map((family) => [family, family] as const);
  const more = localFonts().map((family) => [family, family] as const);
  return [...new Map([...all, ...usual, ...more])];
};
const usualFonts = (fonts: DiagramWords['fonts']): (readonly [string, string])[] => [
  ...[...FONTS, ...JAPANESE].map((family) => [family, family] as const),
  ['serif', fonts.serif],
  ['monospace', fonts.monospace],
];
