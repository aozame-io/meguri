/** How far a fill, an edge and a text are seen through each by itself, and whether there is a text at all. */
import { tidy } from '../canvas/marks';
import type { Fade } from '../model';
import { flag, numberOf, type Find } from './find';
import { number, partsOf, type Read } from './values';

const KEYS = { fill: 'fillOpacity', stroke: 'strokeOpacity', text: 'textOpacity' } as const;
const PARTS = ['fill', 'stroke', 'text'] as const;

function fadeBy(partOf: (part: (typeof PARTS)[number]) => number | undefined): Fade | undefined {
  const found = PARTS.flatMap((part): [string, number][] => {
    const value = partOf(part);
    return value === undefined || value >= 1 ? [] : [[part, Math.max(0, value)]];
  });
  return found.length === 0 ? undefined : Object.fromEntries(found);
}
export function fadeOf(find: Find): { fade?: Fade } {
  const fade = fadeBy((part) => numberOf(find(KEYS[part]), 100) / 100);
  return fade === undefined ? {} : { fade };
}
export const fadeIn = (fade: Fade = {}): Record<string, string | undefined> =>
  Object.fromEntries(
    PARTS.map((part) => {
      const value = fade[part];
      return [KEYS[part], value === undefined ? undefined : String(tidy(value * 100))];
    }),
  );
export const readFade: Read<Fade | undefined> = (value, at) => {
  const { get } = partsOf(value, at);
  return fadeBy((part) => get<number | undefined>(part, number, undefined));
};

/** A text that is there and is not shown. */
export const unseenOf = (find: Find): { unseen?: true } =>
  flag(find('noLabel')) ? { unseen: true } : {};
export const unseenIn = (unseen: boolean | undefined): Record<string, string | undefined> => ({
  noLabel: unseen === true ? '1' : undefined,
});
