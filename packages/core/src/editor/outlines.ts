/** The things of a page as thin lines around their forms, without colors, pictures and effects. */
import { Color, sure } from '../brands';
import { sceneOf, type Scene } from '../draw/scene';
import type { Measure } from '../draw/text';
import { LOOK, type Look, type Page, type TextLook, type Thing } from '../model';

const INK = '#1b1f24';
/** Still there for the pointer. */
const CLEAR = sure(Color, 'transparent');

const bareLook = ({ fill, body, rounded }: Look): Look => ({
  ...LOOK,
  rounded,
  fill: fill === undefined ? undefined : CLEAR,
  body: body === undefined ? undefined : CLEAR,
  stroke: INK,
  strokeWidth: 1,
});
const known = new WeakMap<Thing, Thing>();
/** The same each time, so that a step of a drag draws only what it moves. */
function bared(thing: Thing): Thing {
  if (thing.kind === 'layer') return thing;
  const before = known.get(thing);
  if (before !== undefined) return before;
  const textLook: TextLook = { ...thing.textLook, color: INK, back: undefined, edge: undefined };
  const look = bareLook(thing.look);
  const text = thing.text.map((run) => ({ ...run, color: undefined, back: undefined }));
  const now =
    thing.kind === 'line'
      ? { ...thing, look, textLook, text }
      : { ...thing, look, textLook, text, ...(thing.shape === 'image' && { shape: 'rectangle' }) };
  known.set(thing, now);
  return now;
}

export function createOutlines(measure: Measure): (of: Scene) => Scene {
  let last: { page: Page; scene: Scene } | undefined;
  return ({ page }) => {
    if (last?.page !== page) {
      const bare = { ...page, things: page.things.map(bared) };
      last = { page, scene: sceneOf(bare, { measure, live: true, colors: 'both' }, last?.scene) };
    }
    return last.scene;
  };
}
