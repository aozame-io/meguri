/** The room around the blocks of a piece of HTML. */

/** What a browser leaves above and below them, in font sizes. */
const ROOMS: Readonly<Record<string, number>> = {
  p: 1,
  blockquote: 1,
  dl: 1,
  ul: 1,
  ol: 1,
  pre: 1,
  figure: 1,
  h1: 0.67,
  h2: 0.83,
  h3: 1,
  h4: 1.33,
  h5: 1.67,
  h6: 2.33,
};
/** Blocks that say their own room: others are rarely meant to have one. */
const LENGTH = /^(?<size>-?[\d.]+)(?<unit>px|pt|em)?$/u;
function lengthOf(value: string | undefined, size: number): number | undefined {
  const found = LENGTH.exec(value ?? '')?.groups;
  if (found === undefined) return undefined;
  const by = { px: 1, pt: 4 / 3, em: size }[found['unit'] ?? 'px'] ?? 1;
  const length = Number(found['size']) * by;
  return Number.isFinite(length) ? Math.round(Math.max(0, length) * 100) / 100 : undefined;
}

type Room = { readonly above: number; readonly below: number };
/** `size` is that of its letters, and `depth` how many lists it lies in. */
export function roomAround(tag: string, attrs: string, size: number, depth: number): Room {
  const isInner = depth > 0 && (tag === 'ul' || tag === 'ol');
  const usual = isInner || !Object.hasOwn(ROOMS, tag) ? 0 : (ROOMS[tag] ?? 0) * size;
  const room = { above: Math.round(usual * 100) / 100, below: Math.round(usual * 100) / 100 };
  if (!attrs.includes('margin')) return room;
  attrs
    .matchAll(/margin(?<side>-top|-bottom)?\s*:\s*(?<value>[^;"']+)/giu)
    .forEach(({ groups }) => {
      const parts = (groups?.['value'] ?? '').trim().toLowerCase().split(/\s+/u);
      const top = lengthOf(parts[0], size);
      const bottom = lengthOf(parts[2] ?? parts[0], size);
      if (groups?.['side'] !== '-bottom' && top !== undefined) room.above = top;
      if (groups?.['side'] !== '-top' && bottom !== undefined) room.below = bottom;
    });
  return room;
}
