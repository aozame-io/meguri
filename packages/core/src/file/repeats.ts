/** What is drawn again and again, in a file. A style has a word of our own for it, which diagrams.net keeps. */
import { soundRepeat, type Repeat } from '../repeat';
import type { Find } from './find';
import { flag, number, oneOf, partsOf, type Read } from './values';

const REPEAT = 'meguriRepeat';

export const readRepeat: Read<Repeat | undefined> = (value, at) => {
  const { need, get } = partsOf(value, at);
  if (need('how', oneOf('rows', 'ring')) === 'ring')
    return soundRepeat({
      how: 'ring',
      count: need('count', number),
      radius: need('radius', number),
      upright: get('upright', flag, false) ? true : undefined,
    });
  return soundRepeat({
    how: 'rows',
    across: get('across', number, 1),
    down: get('down', number, 1),
    gapX: get('gapX', number, 0),
    gapY: get('gapY', number, 0),
    turn: get('turn', number, 0),
    size: get('size', number, 1),
  });
};
export function repeatOf(find: Find): { readonly repeats?: Repeat } {
  const [how, ...rest] = find(REPEAT)?.trim().split(/\s+/u) ?? [];
  const numbers = rest.map(Number);
  if (!numbers.every((one) => Number.isFinite(one))) return {};
  const [a = 1, b = how === 'ring' ? 0 : 1, c = 0, d = 0, turn = 0, size = 1] = numbers;
  const repeats =
    how === 'ring'
      ? soundRepeat({ how, count: a, radius: b, upright: c === 1 ? true : undefined })
      : how === 'rows'
        ? soundRepeat({ how, across: a, down: b, gapX: c, gapY: d, turn, size })
        : undefined;
  return repeats === undefined ? {} : { repeats };
}
export function repeatIn(repeat: Repeat | undefined): Record<string, string | undefined> {
  if (repeat === undefined) return {};
  const words =
    repeat.how === 'ring'
      ? [repeat.count, repeat.radius, repeat.upright === true ? 1 : 0]
      : [repeat.across, repeat.down, repeat.gapX, repeat.gapY, repeat.turn ?? 0, repeat.size ?? 1];
  return { [REPEAT]: [repeat.how, ...words].join(' ') };
}
