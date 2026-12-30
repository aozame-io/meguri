/** Two screens and the way between them, for the tests of one that becomes the other. */
import { sceneOf, type Scene } from '../src/draw/scene';
import { guessed } from '../src/draw/text';
import type { Line, Page, Shape, Thing } from '../src/model';
import { between } from '../src/play/between';
import { prototypeOf } from '../src/play/moves';
import { pairsOf, screenPage } from '../src/play/pairing';
import { thingId, thingIds } from './ids';
import { pageOf, part, shape } from './playSamples';

const NOWHERE = { x: 0, y: 0 };
export const laid = (page: Page): Scene => sceneOf(page, { measure: guessed, live: true });
type Setup = { scrolled?: Record<string, { x: number; y: number }> };
/** From the screen `first` at the left to `last`, 400 to the right of it. */
export function way(things: readonly Thing[], { scrolled = {} }: Setup = {}) {
  const scene = laid(
    pageOf(
      shape(thingId('first'), 0, { text: [] }),
      shape(thingId('last'), 400, { text: [] }),
      ...things,
    ),
  );
  const prototype = prototypeOf(scene);
  const [from, to] = thingIds('first', 'last').map((screen) =>
    screenPage(
      {
        scene,
        screen,
        inside: prototype.inside(thingId(screen)),
        scrolledBy: (id) => scrolled[id] ?? NOWHERE,
      },
      guessed,
    ),
  );
  if (from === undefined || to === undefined) throw new Error('no screens');
  const pairs = pairsOf(from, to, [thingId('first'), thingId('last')]);
  const at = between(from, { scene: to, pairs });
  const thingAt = (id: string, when: number): Thing | undefined =>
    at(when).things.find((thing) => thing.id === id);
  return {
    pairs: Object.fromEntries(pairs),
    at,
    shapeAt: (id: string, when: number): Shape => {
      const thing = thingAt(id, when);
      if (thing?.kind !== 'shape') throw new Error(`no ${id}`);
      return thing;
    },
    lineAt: (id: string, when: number): Line | undefined => {
      const thing = thingAt(id, when);
      return thing?.kind === 'line' ? thing : undefined;
    },
    idsAt: (when: number): string[] => at(when).things.map(({ id }) => id),
    /** Where it is on the way, from the corner of the screen. */
    boxAt: (id: string, when: number) => laid(at(when)).placed.get(thingId(id))?.box,
  };
}
export const says = (
  id: string,
  [x, y]: readonly [number, number],
  text: string,
  more: Partial<Shape> = {},
) => ({
  ...part(id, x, y),
  text: text === '' ? [] : [{ text }],
  ...more,
});
