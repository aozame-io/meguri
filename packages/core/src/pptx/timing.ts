/** When the things of a slide come up, as PowerPoint has it: presses, each with what comes with it. */
import type { ThingId } from '../brands';
import { comingOn, ENTRANCE_TIME, RISE, turnsIn, type Entrance } from '../entrance';
import { elementsOf, type XmlElement } from '../file/xml';
import type { Page } from '../model';
import { share, x } from './parts';

/** The numbers that PowerPoint has for these ways to come. */
const PRESETS: Readonly<Record<Entrance['as'], number>> = { once: 1, fade: 10, rise: 42 };

/** The numbers of all that lies in it, its own first. */
export function idsIn(part: XmlElement): string[] {
  const inside = elementsOf(part).flatMap(idsIn);
  const { id } = part.name === 'p:cNvPr' ? part.attrs : {};
  return id === undefined ? inside : [id, ...inside];
}

type Comer = { readonly id: string; readonly as: Entrance['as']; readonly turn: number };
/**
 * What comes, by its number on the slide. PowerPoint has only a group as a whole: one whose parts do not come together is
 * there from the beginning.
 */
function comersIn(
  page: Page,
  tree: readonly XmlElement[],
  thingOf: ReadonlyMap<string, ThingId>,
): Comer[] {
  const coming = comingOn(page);
  if (coming.size === 0) return [];
  return tree.flatMap((part) => {
    const ids = idsIn(part);
    const [id] = ids;
    const inside = ids.flatMap((one) => {
      const thing = thingOf.get(one);
      return thing === undefined ? [] : [coming.get(thing)];
    });
    const [first] = inside;
    if (id === undefined || first === undefined) return [];
    return inside.every((one) => one?.turn === first.turn) ? [{ id, ...first }] : [];
  });
}

const target = (id: string): XmlElement => x('p:tgtEl', {}, x('p:spTgt', { spid: id }));
const named = (name: string): XmlElement => x('p:attrNameLst', {}, x('p:attrName', {}, name));
const on = (event: 'onPrev' | 'onNext'): XmlElement =>
  x('p:cond', { evt: event, delay: 0 }, x('p:tgtEl', {}, x('p:sldTgt')));
const at = (time: number, val: string): XmlElement =>
  x('p:tav', { tm: share(time) }, x('p:val', {}, x('p:strVal', { val })));

/** The slide's own clock, with a number for each of its parts. */
export function timingOf(
  page: Page,
  tree: readonly XmlElement[],
  { thingOf, height }: { readonly thingOf: ReadonlyMap<string, ThingId>; readonly height: number },
): XmlElement | undefined {
  const comers = comersIn(page, tree, thingOf);
  if (comers.length === 0) return undefined;
  let last = 0;
  const node = (
    attrs: Readonly<Record<string, string | number>>,
    ...inside: readonly XmlElement[]
  ): XmlElement => {
    last += 1;
    return x('p:cTn', { id: last, ...attrs }, ...inside);
  };
  // The numbers go from the outside in, so the outer one is made first
  const holding = (
    attrs: Readonly<Record<string, string | number>>,
    delay: string | undefined,
    inside: () => readonly XmlElement[],
  ): XmlElement => {
    const own = node(attrs);
    const starts = delay === undefined ? [] : [x('p:stCondLst', {}, x('p:cond', { delay }))];
    return { ...own, children: [...starts, x('p:childTnLst', {}, ...inside())] };
  };
  const appears = (id: string): XmlElement => {
    const start = x('p:stCondLst', {}, x('p:cond', { delay: 0 }));
    const own = node({ dur: 1, fill: 'hold' }, start);
    return x(
      'p:set',
      {},
      x('p:cBhvr', {}, own, target(id), named('style.visibility')),
      x('p:to', {}, x('p:strVal', { val: 'visible' })),
    );
  };
  const fades = (id: string): XmlElement =>
    x(
      'p:animEffect',
      { transition: 'in', filter: 'fade' },
      x('p:cBhvr', {}, node({ dur: ENTRANCE_TIME }), target(id)),
    );
  const rises = (id: string): XmlElement => {
    // Lengths are parts of the height of the slide here
    const below = (RISE / height).toFixed(4);
    return x(
      'p:anim',
      { calcmode: 'lin', valueType: 'num' },
      x(
        'p:cBhvr',
        { additive: 'base' },
        node({ dur: ENTRANCE_TIME, fill: 'hold' }),
        target(id),
        named('ppt_y'),
      ),
      x('p:tavLst', {}, at(0, `#ppt_y+${below}`), at(1, '#ppt_y')),
    );
  };
  const effect = ({ id, as }: Comer, isFirst: boolean): XmlElement =>
    x(
      'p:par',
      {},
      holding(
        {
          presetID: PRESETS[as],
          presetClass: 'entr',
          presetSubtype: 0,
          fill: 'hold',
          nodeType: isFirst ? 'clickEffect' : 'withEffect',
        },
        '0',
        () => [
          appears(id),
          ...(as === 'once' ? [] : [fades(id)]),
          ...(as === 'rise' ? [rises(id)] : []),
        ],
      ),
    );
  const press = (turn: number): XmlElement[] => {
    const together = comers.filter((one) => one.turn === turn);
    if (together.length === 0) return [];
    const inside = (): XmlElement[] => together.map((one, i) => effect(one, i === 0));
    const inner = (): XmlElement[] => [x('p:par', {}, holding({ fill: 'hold' }, '0', inside))];
    return [x('p:par', {}, holding({ fill: 'hold' }, 'indefinite', inner))];
  };
  const turns = Array.from({ length: turnsIn(comingOn(page)) }, (_, i) => i + 1);
  const root = holding(
    { dur: 'indefinite', restart: 'never', nodeType: 'tmRoot' },
    undefined,
    () => [
      x(
        'p:seq',
        { concurrent: true, nextAc: 'seek' },
        holding({ dur: 'indefinite', nodeType: 'mainSeq' }, undefined, () =>
          turns.flatMap((turn) => press(turn)),
        ),
        x('p:prevCondLst', {}, on('onPrev')),
        x('p:nextCondLst', {}, on('onNext')),
      ),
    ],
  );
  return x('p:timing', {}, x('p:tnLst', {}, x('p:par', {}, root)));
}
