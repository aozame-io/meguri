/** What is seen on the way from one screen to another whose things move to their new places. */
import { NO_THING, ThingId, sure } from '../brands';
import { minus, type Point } from '../canvas/geometry';
import type { Scene } from '../draw/scene';
import { newLayer, type End, type Line, type Page, type Shape, type Thing } from '../model';
import {
  bodyOf,
  boxAt,
  endAt,
  faint,
  letters,
  lookAt,
  part,
  point,
  textLookAt,
  wordless,
  wordsOf,
} from './blends';
import { drawnOn, GROUND, type Drawn } from './pairing';

const cornerOf = (scene: Scene, id: ThingId | undefined): Point | undefined =>
  scene.placed.get(id ?? NO_THING)?.box;

const lineAt = (was: Line, now: Line, at: number): Line => ({
  ...now,
  from: endAt(was.from, now.from, at),
  to: endAt(was.to, now.to, at),
  via: now.via.map((one, i) => point(was.via[i] ?? one, one, at)),
  textAt: point(was.textAt, now.textAt, at),
  textBy: point(was.textBy, now.textBy, at),
  look: lookAt(was.look, now.look, at),
  textLook: textLookAt(was.textLook, now.textLook, at),
  darks: { ...was.darks, ...now.darks },
});

type Two = { readonly scene: Scene; readonly pairs: ReadonlyMap<ThingId, ThingId> };

/** The page at a part of the way: 0 is the first screen, and 1 the second. With a spring it is more than 1 for a while. */
export function between(from: Scene, { scene: to, pairs }: Two): (at: number) => Page {
  const next = new Map([...pairs].map(([id, was]) => [was, id]));
  /** Ids of the first screen that the second one may have too. */
  const old = (id: ThingId): ThingId =>
    id === GROUND ? id : (next.get(id) ?? sure(ThingId, `was ${id}`));
  const oldEnd = (end: End): End =>
    end.thing === undefined ? end : { ...end, thing: old(end.thing) };
  const cornerAt = (id: ThingId | undefined, at: number): Point => {
    const now = cornerOf(to, id) ?? { x: 0, y: 0 };
    return point(cornerOf(from, pairs.get(id ?? NO_THING)) ?? now, now, at);
  };
  /** Its place in what it lies in then, which moves itself. */
  const placeAt = (was: Shape, now: Shape, at: number): Pick<Shape, 'box' | 'placed'> => {
    const isWithin =
      now.parent === GROUND
        ? was.parent === GROUND
        : pairs.get(now.parent ?? NO_THING) === was.parent;
    const box = boxAt(was.box, now.box, at);
    if (isWithin && (was.placed === undefined) === (now.placed === undefined))
      return {
        box,
        placed: was.placed && now.placed && point(was.placed, now.placed, at),
      };
    const outer = now.parent === GROUND ? { x: 0, y: 0 } : cornerAt(now.parent, at);
    return { box: { ...box, ...minus(cornerAt(now.id, at), outer) }, placed: undefined };
  };
  const shapeAt = (was: Shape, now: Shape, at: number): Shape => ({
    ...now,
    ...placeAt(was, now, at),
    rotation: part(was.rotation, now.rotation, at),
    params: Object.fromEntries(
      Object.entries(now.params).map(([name, value]) => [
        name,
        part(was.params[name] ?? value, value, at),
      ]),
    ),
    look: lookAt(was.look, now.look, at),
    textLook: textLookAt(was.textLook, now.textLook, at),
    darks: { ...was.darks, ...now.darks },
  });
  const isOneWay = (was: Line, now: Line): boolean =>
    [
      [was.from, now.from],
      [was.to, now.to],
    ].every(
      ([a, b]) =>
        (a?.thing === undefined ? undefined : old(a.thing)) === b?.thing &&
        (a?.at === undefined) === (b?.at === undefined) &&
        (a?.point === undefined) === (b?.point === undefined),
    );
  const going = (thing: Drawn, at: number): Drawn => {
    const own = { id: old(thing.id), parent: old(thing.parent ?? GROUND) };
    const gone =
      thing.kind === 'shape'
        ? { ...thing, ...own }
        : { ...thing, ...own, from: oldEnd(thing.from), to: oldEnd(thing.to) };
    return faint(gone, 1 - at);
  };
  /** One thing on its way, with what it was where that has to fade. */
  const onWay = (was: Drawn, now: Drawn, at: number): Drawn[] => {
    if (was.kind === 'line' || now.kind === 'line') {
      if (was.kind !== 'line' || now.kind !== 'line') return [];
      const isAlike = bodyOf(was) === bodyOf(now) && wordsOf(was) === wordsOf(now);
      return isAlike && isOneWay(was, now)
        ? [lineAt(was, now, at)]
        : [{ ...going(was, at), id: sure(ThingId, `was ${was.id}`) }, faint(now, at)];
    }
    const moved = shapeAt(was, now, at);
    const { box, rotation, placed, parent } = moved;
    /** The first one, in the place that the second one has by now. */
    const before: Shape = { ...was, box, rotation, placed, parent };
    if (bodyOf(was) !== bodyOf(now)) {
      const all: Shape = {
        ...before,
        id: sure(ThingId, `was ${was.id}`),
        container: false,
        clips: undefined,
        masks: undefined,
        scrolls: undefined,
      };
      // The last one stays until the next one covers half of it: both faint would let the paper through
      return [faint(all, 2 - 2 * at), faint({ ...now, box, rotation, placed, parent }, at)];
    }
    return wordsOf(was) === wordsOf(now)
      ? [moved]
      : [
          wordless(moved),
          faint(letters(before, sure(ThingId, `was ${was.id}`)), 1 - at),
          faint(
            letters({ ...now, box, rotation, placed, parent }, sure(ThingId, `says ${now.id}`)),
            at,
          ),
        ];
  };
  /** What is only on the first screen, after the last thing below it that is on both. */
  const left = new Map<string, Drawn[]>();
  let below = '';
  drawnOn(from).forEach((thing) => {
    const same = next.get(thing.id);
    if (same === undefined) left.set(below, [...(left.get(below) ?? []), thing]);
    else below = same;
  });
  return (at) => {
    const leaving = (id: string): Drawn[] => (left.get(id) ?? []).map((thing) => going(thing, at));
    const things = drawnOn(to).flatMap((now): Thing[] => {
      const was = from.family.byId.get(pairs.get(now.id) ?? '');
      const own =
        was === undefined || was.kind === 'layer' ? [faint(now, at)] : onWay(was, now, at);
      own.push(...leaving(now.id));
      return own;
    });
    return { ...to.page, things: [newLayer(GROUND), ...leaving(''), ...things] };
  };
}
