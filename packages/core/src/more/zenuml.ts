/** ZenUML: a sequence diagram that is written as the code of a program, `A.method(x) { B.other() }`. */
import { NO_THING } from '../brands';
import type { Thing } from '../model';
import { playedThings } from '../written/staged';
import type { Kind } from './kind';
import { sheetFor, titled } from './sheet';
import { playIn } from './zenumlPlay';

const lowered = (thing: Thing, by: number): Thing => {
  if (thing.kind === 'layer') return thing;
  return thing.kind === 'line'
    ? { ...thing, via: thing.via.map(({ x, y }) => ({ x, y: y + by })) }
    : { ...thing, box: { ...thing.box, y: thing.box.y + by } };
};

export const ZENUML: Kind = {
  header: /^zenuml(?!\S)/u,
  tell(text, home) {
    const { title, ...script } = playIn(text);
    const played = playedThings(script, home);
    const says = [{ at: [0, text.length] as const }];
    const boxes = new Map(
      played.flatMap((one) => (one.kind === 'shape' ? [[one.id, one] as const] : [])),
    );
    const own = [...boxes.values()].filter(({ parent }) => parent === home.layer);
    const width = Math.max(0, ...own.map(({ box }) => box.x + box.width));
    // The small pictures of the players stand on their lines, and higher than those
    const highest = Math.min(
      0,
      ...[...boxes.values()].map(
        ({ parent, box }) => box.y + (boxes.get(parent ?? NO_THING)?.box.y ?? 0),
      ),
    );
    const sheet = sheetFor(home);
    const top = titled(sheet, title, width).top - highest;
    return {
      things: [
        ...sheet.things,
        ...played.map((thing) => (thing.parent === home.layer ? lowered(thing, top) : thing)),
      ],
      says,
    };
  },
  write: () => undefined,
  isPlotted: true,
};
