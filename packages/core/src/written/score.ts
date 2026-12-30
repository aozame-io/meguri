import { NO_COLOR, NO_THING } from '../brands';
import type { Box } from '../canvas/geometry';
/** Reads a sequence diagram on a page: who takes part, and all that happens, with the height that each of it has. */
import { colorOf } from '../file/color';
import { keyOfArrow } from '../looks';
import { plain, type End, type Line, type Shape, type Thing } from '../model';
import { around, placeOf, type Family } from '../shapes/place';
import type { Company, Player, Step } from './script';
import { FIGURES } from './sequence';

/** Something that happens. Its key says what it is on the page: the mark of a thing, and which end or part of that. */
export type Cue = {
  readonly key: string;
  readonly y: number;
  readonly step: Step;
  /** Of the beginning, a further part or the end of a frame: the key of that. */
  readonly frame?: string | undefined;
};
export type Score = {
  /** From the left to the right. */
  readonly players: readonly Player[];
  readonly companies: readonly (Company & { readonly key: string })[];
  /** Those who go before the end. */
  readonly crossed: ReadonlySet<string>;
  readonly cues: readonly Cue[];
};
/** Where a player stood when all heights were given, and what the text calls the things of the page. */
export type Known = {
  readonly boxes: ReadonlyMap<string, Box>;
  readonly marks: ReadonlyMap<string, string>;
  readonly nameOf: (label: string) => string;
};

const WORDS: ReadonlySet<string> = new Set(['loop', 'alt', 'opt', 'par', 'critical', 'break']);
/** Only these have further parts. */
const PARTED: ReadonlySet<string> = new Set(['alt', 'par', 'critical']);
const FORMS: ReadonlySet<string> = new Set(Object.values(FIGURES));
const labelIn = (thing: Thing): string =>
  plain(thing.text)
    .split('\n')
    .map((line) => line.replaceAll(/\s+/gu, ' ').trim())
    .join('\n')
    .trim();
const headIn = (key: string): string => {
  if (key === 'none' || key === 'cross') return key;
  return /^(?:open|async)/u.test(key) ? 'open' : 'block';
};
const middleOf = (all: readonly number[]): number =>
  all.toSorted((a, b) => a - b)[Math.floor(all.length / 2)] ?? 0;

export function scoreOf(
  family: Family,
  things: readonly Thing[],
  { boxes, marks, nameOf }: Known,
): Score {
  const shapes = things.filter((thing): thing is Shape => thing.kind === 'shape');
  const boxOf = (shape: Shape): Box => placeOf(family, shape).box;
  const childrenOf = ({ id }: Shape): Shape[] =>
    (family.within.get(id) ?? []).filter((one): one is Shape => one.kind === 'shape');
  const markOf = ({ id }: Thing): string => marks.get(id) ?? id;
  const isMarked = (thing: Thing, what: string): boolean => markOf(thing).startsWith(`${what} `);

  const stands = shapes
    .filter(({ shape }) => shape === 'umlLifeline')
    .map((shape) => ({ shape, box: boxOf(shape) }))
    .toSorted((a, b) => a.box.x + a.box.width / 2 - b.box.x - b.box.width / 2)
    .map(({ shape, box }) => {
      const id = marks.get(shape.id)?.slice('player '.length) ?? nameOf(labelIn(shape));
      return { shape, box, id };
    });
  const standOf = new Map(stands.map((one) => [one.shape.id, one]));
  const crossed = new Set<string>();
  const players = stands.map(({ shape, id }): Player => {
    const parts = childrenOf(shape);
    if (parts.some((part) => part.shape === 'umlDestroy')) crossed.add(id);
    const figure = parts.find((part) => FORMS.has(part.shape) && part.box.y < 0)?.shape;
    return { id, label: labelIn(shape), figure };
  });

  // Heights as if nobody had moved a player: another height for one of them is none for what happens there
  const shift = middleOf(stands.map(({ id, box }) => (boxes.get(id)?.y ?? box.y) - box.y));
  const levelOn = (stand: (typeof stands)[number] | undefined, y: number): number => {
    const was = boxes.get(stand?.id ?? '');
    if (stand === undefined || was === undefined) return y + shift;
    return was.y + ((y - stand.box.y) * was.height) / Math.max(1, stand.box.height);
  };
  const playerAt = ({ thing: id }: End) => {
    const thing = family.byId.get(id ?? '');
    return thing === undefined
      ? undefined
      : [thing, ...around(family, thing)]
          .map((one) => standOf.get(one.id))
          .find((one) => one !== undefined);
  };
  const heightOf = (end: End): number | undefined => {
    const thing = family.byId.get(end.thing ?? '');
    if (thing?.kind !== 'shape' || end.at === undefined) return undefined;
    const box = boxOf(thing);
    return levelOn(playerAt(end), box.y + end.at.y * box.height);
  };

  const cues: Cue[] = [];
  const messageOf = (line: Line): void => {
    const heads = [line.start, line.end].map((arrow) => headIn(keyOfArrow(arrow)));
    const [start = 'none', end = 'none'] = heads;
    const isTurned = start !== 'none' && end === 'none';
    const [a, b] = isTurned ? [line.to, line.from] : [line.from, line.to];
    const [from, to] = [playerAt(a)?.id, playerAt(b)?.id];
    if (from === undefined || to === undefined) return;
    const isBoth = start !== 'none' && end !== 'none';
    const step = {
      kind: 'message',
      from,
      to,
      label: labelIn(line),
      start: isBoth ? 'block' : 'none',
      end: isBoth ? 'block' : isTurned ? start : end,
      isDashed: line.look.dash.length > 0,
      begins: false,
      ends: false,
    } as const;
    cues.push({ key: markOf(line), y: heightOf(line.from) ?? heightOf(line.to) ?? Infinity, step });
  };
  const noteOf = (shape: Shape): void => {
    const box = boxOf(shape);
    const label = labelIn(shape);
    const middles = stands.map((one) => ({ id: one.id, x: one.box.x + one.box.width / 2 }));
    const over = middles
      .filter(({ x }) => x >= box.x && x <= box.x + box.width)
      .map(({ id }) => id);
    const far = ({ x }: { x: number }): number => Math.max(box.x - x, x - box.x - box.width);
    const [near] = middles.toSorted((p, q) => far(p) - far(q));
    if (near === undefined) return;
    const of = over.length === 0 ? [near.id] : [...new Set([over[0] ?? '', over.at(-1) ?? ''])];
    const beside = near.x < box.x ? 'right' : 'left';
    const step = { kind: 'note', side: over.length === 0 ? beside : 'over', of, label } as const;
    cues.push({ key: markOf(shape), y: box.y + shift, step });
  };
  const barOf = (shape: Shape): void => {
    const stand = standOf.get(shape.parent ?? NO_THING);
    if (stand === undefined) return;
    const top = (boxes.get(stand.id)?.y ?? stand.box.y + shift) + shape.box.y;
    const key = markOf(shape);
    cues.push(
      { key: `${key} begins`, y: top, step: { kind: 'work', id: stand.id, begins: true } },
      {
        key: `${key} ends`,
        y: top + shape.box.height,
        step: { kind: 'work', id: stand.id, begins: false },
      },
    );
  };
  const frameOf = (shape: Shape): void => {
    const [box, key] = [boxOf(shape), markOf(shape)];
    const top = box.y + shift;
    const word = labelIn(shape);
    const isKnown = WORDS.has(word.toLowerCase());
    const parts = childrenOf(shape);
    const rules = parts
      .filter((part) => part.shape === 'line')
      .toSorted((a, b) => a.box.y - b.box.y);
    const said = parts.filter((part) => part.shape === 'text');
    const labelAt = (i: number): string => {
      const [from, to] = [rules[i - 1]?.box.y ?? -Infinity, rules[i]?.box.y ?? Infinity];
      const found = said.find((one) => one.box.y > from - 1 && one.box.y < to - 1);
      return found === undefined ? '' : labelIn(found).replaceAll(/^\[|\]$/gu, '');
    };
    const isColor = shape.shape === 'rectangle';
    const open = isColor
      ? { word: '', label: '', fill: shape.look.fill ?? NO_COLOR }
      : isKnown
        ? { word: word.toLowerCase(), label: labelAt(0) }
        : { word: 'opt', label: labelAt(0) === '' ? word : labelAt(0) };
    cues.push({ key, y: top, step: { kind: 'open', ...open }, frame: key });
    if (PARTED.has(open.word))
      rules.forEach((rule, i) => {
        const y = top + rule.box.y + rule.box.height / 2;
        cues.push({
          key: markOf(rule),
          y,
          step: { kind: 'part', label: labelAt(i + 1) },
          frame: key,
        });
      });
    cues.push({ key: `${key} closes`, y: top + box.height, step: { kind: 'close' }, frame: key });
  };
  const companies: (Company & { key: string })[] = [];
  things.forEach((thing) => {
    if (thing.kind === 'line') messageOf(thing);
    if (thing.kind !== 'shape') return;
    if (isMarked(thing, 'note') || (thing.shape === 'note' && !marks.has(thing.id))) noteOf(thing);
    else if (isMarked(thing, 'frame') || (thing.shape === 'umlFrame' && !marks.has(thing.id)))
      frameOf(thing);
    else if (
      isMarked(thing, 'bar') ||
      (thing.shape === 'rectangle' && standOf.has(thing.parent ?? NO_THING))
    )
      barOf(thing);
    else if (isMarked(thing, 'company')) {
      const box = boxOf(thing);
      const inside = stands.filter((one) => {
        const x = one.box.x + one.box.width / 2;
        return x > box.x && x < box.x + box.width;
      });
      const fill = colorOf(thing.look.fill ?? '');
      const own = inside.map(({ id }) => id);
      companies.push({ key: markOf(thing), label: labelIn(thing), fill, players: own });
    }
  });
  return { players, companies, crossed, cues };
}
