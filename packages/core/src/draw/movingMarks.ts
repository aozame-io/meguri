/**
 * Shapes that move in an SVG file, by themselves and without a script. A shape and what lies in it are drawn once and moved
 * by rules of CSS. What cannot be said so, such as a line to a shape that moves away, is drawn anew for each moment.
 */
import type { ThingId } from '../brands';
import { boxAround, cornersOf, middle, type Box } from '../canvas/geometry';
import { mark, svgText, tidy, tidyPart, type Mark } from '../canvas/marks';
import type { Page, Thing } from '../model';
import { roundOf, type Motion } from '../motion';
import { movingOn, pageAt, type Mover } from '../shapes/motions';
import { around } from '../shapes/place';
import { framesOf } from './cutting';
import { motionAs } from './motionRules';
import { sceneOf, type Scene } from './scene';
import { signsOf } from './sceneStep';
import type { DrawOptions } from './thingParts';

const LONGEST = 20_000;
const STEP = 40;
const MOST_MOMENTS = 200;
/** So many are looked at to see what else changes, and how far it goes. */
const LOOKS = 12;

type Reel = { readonly times: readonly number[]; readonly step: number; readonly isOnce: boolean };
function reelFor(motions: readonly Motion[]): Reel {
  const round = Math.min(LONGEST, roundOf(motions));
  const isOnce = motions.every(({ again }) => again === undefined);
  const step = Math.max(STEP, round / MOST_MOMENTS);
  // What goes on is as at the beginning when it is over, and has no picture of its own for that
  const count = Math.max(1, Math.round(round / step)) + (isOnce ? 1 : 0);
  return {
    times: Array.from({ length: count }, (_, i) => Math.min(round, i * step)),
    step,
    isOnce,
  };
}
const looksAt = (motions: readonly Motion[]): readonly number[] => {
  const round = Math.min(LONGEST, roundOf(motions));
  return Array.from({ length: LOOKS + 1 }, (_, i) => (round * i) / LOOKS);
};

const LINK = /#(?<name>[\w.-]+)/gu;
const namesIn = ({ attrs, children }: Mark): string[] => [
  ...(attrs['id'] === undefined ? [] : [String(attrs['id'])]),
  ...children.flatMap((child) => (typeof child === 'string' ? [] : namesIn(child))),
];
/** The same with other names for all that has one in it: two moments of a thing have the same ones. */
function renamed(one: Mark, end: string): Mark {
  const names = new Set(namesIn(one));
  if (names.size === 0) return one;
  const within = (now: Mark): Mark => ({
    ...now,
    attrs: Object.fromEntries(
      Object.entries(now.attrs).map(([name, value]) => {
        if (name === 'id') return [name, `${String(value)}${end}`];
        if (typeof value !== 'string' || !value.includes('#')) return [name, value];
        return [
          name,
          value.replaceAll(LINK, (all: string, link: string) =>
            names.has(link) ? all + end : all,
          ),
        ];
      }),
    ),
    children: now.children.map((child) => (typeof child === 'string' ? child : within(child))),
  });
  return within(one);
}

const isTurned = (thing: Thing): boolean => thing.kind === 'shape' && thing.rotation !== 0;
const repeats = (thing: Thing): boolean => thing.kind === 'shape' && thing.repeats !== undefined;

type Moving = Mover & { readonly motion: Motion };
export type MovingMarks = {
  readonly marks: readonly Mark[];
  /** The rules that move them. */
  readonly style: string;
};
/** The marks of the scene, which is drawn of `page` as it stands, with what lets them move. */
export function movingMarks(page: Page, scene: Scene, options: DrawOptions): MovingMarks {
  const { family } = scene;
  const all = movingOn(page);
  if (all.length === 0) return { marks: scene.marks, style: '' };
  const movers = new Map<string, Moving>(
    all.flatMap((shape) => {
      const { motion } = shape;
      return motion === undefined ? [] : [[shape.id, { ...shape, motion }] as const];
    }),
  );
  const motions = [...movers.values()].map(({ motion }) => motion);
  /** What moves it, from the outside inwards. */
  const chainOf = (thing: Thing): readonly Moving[] =>
    [thing, ...around(family, thing)].flatMap(({ id }) => movers.get(id) ?? []).toReversed();
  const known = new Map<number, Scene>();
  const sceneAt = (time: number): Scene => {
    const before = known.get(time);
    if (before !== undefined) return before;
    const made = sceneOf(pageAt(page, time), options);
    known.set(time, made);
    return made;
  };
  const isTied = signsOf(scene).frosts;
  const goesWith = (thing: Thing | undefined, chain: readonly Mover[]): boolean => {
    if (thing === undefined) return true;
    const own = chainOf(thing);
    return own.length === chain.length && own.every(({ id }, i) => id === chain[i]?.id);
  };
  /** Whether moving the picture of it is all that happens. */
  const goesAlong = (thing: Thing, chain: readonly Mover[]): boolean => {
    // No rule draws a line in part
    if (movers.get(thing.id)?.motion.keys.drawn !== undefined) return false;
    if (isTied || [thing, ...around(family, thing)].some(repeats)) return false;
    // In what is turned, across is not across on the sheet
    if (chain.some((shape) => around(family, shape).some(isTurned))) return false;
    // What cuts it off has to go the same way
    if (!framesOf(scene, thing.id).every(({ shape }) => goesWith(shape, chain))) return false;
    if (thing.kind !== 'line') return true;
    const outer = chain.filter(({ id }) => id !== thing.id);
    return [thing.from.thing, thing.to.thing].every((id) =>
      goesWith(id === undefined ? undefined : family.byId.get(id), outer),
    );
  };

  const rules = new Map<string, string>();
  const names = new Map([...movers.keys()].map((id, i) => [id, `meguri-m${String(i)}`]));
  const moved = (one: Mark, shape: Moving): Mark => {
    const name = names.get(shape.id) ?? '';
    const at = scene.placed.get(shape.id)?.box;
    if (!rules.has(name)) {
      const { rule, blocks } = motionAs(shape.motion, { word: name, opacity: 1 });
      // A line only gets fainter, for which it has no middle
      const { x, y } = at === undefined ? { x: 0, y: 0 } : middle(at);
      const origin = `transform-origin:${String(tidy(x))}px ${String(tidy(y))}px`;
      rules.set(name, [`.${name}{${origin};${rule}}`, ...blocks].join('\n'));
    }
    return mark('g', { class: name }, [one]);
  };

  let flips = 0;
  /** One picture after the other, and the one that is drawn for who asked for less motion. */
  const flipped = (id: ThingId, still: Mark, own: readonly Motion[]): Mark => {
    const { times, step, isOnce } = reelFor(own);
    const name = `meguri-f${String(flips)}`;
    flips += 1;
    const seen = 'visibility:visible';
    const time = isOnce ? step : step * times.length;
    const share = tidyPart(100 / times.length);
    rules.set(
      name,
      isOnce
        ? `@keyframes ${name}{from,to{${seen}}}`
        : `@keyframes ${name}{from{${seen}}${String(share)}%,to{visibility:hidden}}`,
    );
    const frames = times.flatMap((moment, i) => {
      const now = sceneAt(moment).markOf(id);
      if (now === undefined) return [];
      const stays = isOnce ? (i === times.length - 1 ? ' forwards' : '') : ' infinite';
      const style = `--flip:${name} ${String(tidy(time))}ms step-end ${String(tidy(i * step))}ms${stays}`;
      return [mark('g', { class: 'meguri-f', style }, [renamed(now, `-${name}-${String(i)}`)])];
    });
    return mark('g', {}, [mark('g', { class: 'meguri-s' }, [still]), ...frames]);
  };

  const marks = scene.marks.map((one): Mark => {
    const thing = one.key === undefined ? undefined : family.byId.get(one.key);
    if (thing === undefined || thing.kind === 'layer') return one;
    const chain = chainOf(thing);
    if (chain.length > 0 && goesAlong(thing, chain))
      return { ...chain.toReversed().reduce(moved, one), key: one.key };
    const text = svgText(one);
    const isStill = looksAt(motions).every((time) => {
      const now = sceneAt(time).markOf(thing.id);
      return now !== undefined && svgText(now) === text;
    });
    if (isStill) return one;
    const ends =
      thing.kind === 'line'
        ? [thing.from.thing, thing.to.thing].flatMap((id) => family.byId.get(id ?? '') ?? [])
        : [];
    const own = [thing, ...ends].flatMap(chainOf).map(({ motion }) => motion);
    return { ...flipped(thing.id, one, own.length === 0 ? motions : own), key: one.key };
  });
  const flipRule =
    flips === 0 ? '' : '.meguri-s{visibility:hidden}.meguri-f{animation:var(--flip)}';
  return {
    marks,
    style: `.meguri-f{visibility:hidden}@media (prefers-reduced-motion:no-preference){${flipRule}${[...rules.values()].join('\n')}}`,
  };
}

/** All that its motions reach, on the sheet. `boundsAt`: what is drawn of a page. */
export function reachOf(page: Page, boundsAt: (page: Page) => Box | undefined): Box | undefined {
  const motions = movingOn(page).flatMap(({ motion }) => motion ?? []);
  const boxes = looksAt(motions).flatMap((time) => boundsAt(pageAt(page, time)) ?? []);
  return boxAround(boxes.flatMap(cornersOf));
}
