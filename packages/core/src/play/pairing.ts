/** One screen by itself, and which things on it are the same as on another one. */
import { NO_THING, ThingId, sure } from '../brands';
import { add, minus, type Point } from '../canvas/geometry';
import { sceneOf, type Scene } from '../draw/scene';
import type { Measure } from '../draw/text';
import { newLayer, plain, type End, type Line, type Page, type Shape, type Thing } from '../model';
import { around } from '../shapes/place';
import { staysIn } from './scrolling';

export type Drawn = Shape | Line;
/** Where all things of a screen by itself lie. */
export const GROUND = sure(ThingId, 'ground');

const moved = (end: End, by: Point): End =>
  end.point === undefined ? end : { ...end, point: add(end.point, by) };
const shifted = <T extends Drawn>(thing: T, by: Point): T =>
  thing.kind === 'shape'
    ? { ...thing, box: { ...thing.box, ...add(thing.box, by) } }
    : {
        ...thing,
        from: moved(thing.from, by),
        to: moved(thing.to, by),
        via: thing.via.map((point) => add(point, by)),
      };

type Seen = {
  readonly scene: Scene;
  readonly screen: ThingId;
  /** The ids of all that is seen with it. */
  readonly inside: readonly string[];
  /** How far a frame on it is scrolled. */
  readonly scrolledBy: (id: ThingId) => Point;
};
/** The screen as a page with nothing else on it, whose corner is that of the screen. */
export function screenPage({ scene, screen, inside, scrolledBy }: Seen, measure: Measure): Scene {
  const { family, placed, lines, page } = scene;
  const there = new Set([screen, ...inside]);
  const corner = placed.get(screen)?.box ?? { x: 0, y: 0 };
  const things = scene.order.flatMap((thing): Thing[] => {
    if (thing.kind === 'layer' || !there.has(thing.id)) return [];
    const { parent } = thing;
    if (thing.id !== screen && parent !== undefined && there.has(parent)) {
      const [by, isStill] = [scrolledBy(parent), staysIn(family, thing.id, parent)];
      return [
        isStill || (by.x === 0 && by.y === 0) ? thing : shifted(thing, minus({ x: 0, y: 0 }, by)),
      ];
    }
    const own = { parent: GROUND };
    const at = placed.get(thing.id);
    if (thing.kind === 'shape')
      return at === undefined
        ? []
        : [
            {
              ...thing,
              ...own,
              placed: undefined,
              rotation: at.rotation,
              box: { ...at.box, ...minus(at.box, corner) },
            },
          ];
    return [
      { ...shifted(thing, minus(lines.get(thing.id)?.origin ?? { x: 0, y: 0 }, corner)), ...own },
    ];
  });
  const alone: Page = { ...page, things: [newLayer(GROUND), ...things], comments: undefined };
  return sceneOf(alone, { measure, live: true });
}

const NAMES: readonly ((thing: Drawn) => string | undefined)[] = [
  ({ name }) => name,
  ({ text }) => plain(text).trim(),
  ({ copyOf }) => copyOf,
  // Those that nobody gave a name or a text
  (thing) =>
    thing.name === undefined && plain(thing.text).trim() === ''
      ? thing.kind === 'shape'
        ? thing.shape
        : 'line'
      : undefined,
];
export const drawnOn = ({ order }: Scene): Drawn[] =>
  order.flatMap((thing) => (thing.kind === 'layer' ? [] : [thing]));

/**
 * The things of the second screen that are on the first one too, by their ids, with the ids that they have there: those with the same name, the same text, or
 * from the same component. Of several, the first goes with the first. The screens themselves always go together.
 */
export function pairsOf(
  from: Scene,
  to: Scene,
  screens: readonly [ThingId, ThingId],
): Map<ThingId, ThingId> {
  const pairs = new Map([[screens[1], screens[0]]]);
  const taken = new Set([screens[0]]);
  NAMES.forEach((nameOf) => {
    const waiting = new Map<string, ThingId[]>();
    const keyOf = (thing: Drawn): string | undefined => {
      const name = nameOf(thing) ?? '';
      return name === '' ? undefined : `${thing.kind} ${name}`;
    };
    drawnOn(from).forEach((thing) => {
      const key = keyOf(thing);
      if (key !== undefined && !taken.has(thing.id))
        waiting.set(key, [...(waiting.get(key) ?? []), thing.id]);
    });
    drawnOn(to).forEach((thing) => {
      if (pairs.has(thing.id)) return;
      const same = waiting.get(keyOf(thing) ?? '')?.shift();
      if (same === undefined) return;
      pairs.set(thing.id, same);
      taken.add(same);
    });
  });
  // What stands on a line has its place along that
  [...pairs].forEach(([id, was]) => {
    const [a, b] = [from.family.byId.get(was), to.family.byId.get(id)];
    if (a === undefined || b === undefined) return;
    const lines = [around(from.family, a)[0], around(to.family, b)[0]];
    if (
      lines.some((one) => one?.kind === 'line') &&
      pairs.get(lines[1]?.id ?? NO_THING) !== lines[0]?.id
    )
      pairs.delete(id);
  });
  return pairs;
}
