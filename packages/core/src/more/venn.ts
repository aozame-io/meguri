/** Venn diagrams: sets that lie over each other, and what they have in common. */
import type { Point } from '../canvas/geometry';
import { quoted } from '../written/saying';
import { classes } from '../written/words';
import type { Kind, Range, Statement } from './kind';
import { foundIn, linesOf, listIn, type Found } from './lines';
import { colorsAt, highFor, NO_LOOK, sheetFor, titled } from './sheet';
import { labelIn } from './side';
import {
  inBrackets,
  outOfBrackets,
  shows,
  titleIn,
  titleSaid,
  unquoted,
  type Title,
} from './titles';

const ID = String.raw`(?:"[^"]*"|[A-Za-z_][\w-]*)`;
const IDS = String.raw`${ID}(?:\s*,\s*${ID})*`;
const LABEL = String.raw`\s*(?<label>\["[^"]*"\s*\]|\[[^\]"]*\])?`;
const SIZE = String.raw`\s*(?::\s*(?<size>[+-]?(?:\d+(?:\.\d+)?|\.\d+)))?`;
const AREA = new RegExp(String.raw`^(?<word>set|union)\s+(?<ids>${IDS})${LABEL}${SIZE}$`, 'diu');
const TEXT = new RegExp(
  String.raw`^text\s+(?:(?<ids>${IDS})\s+)?(?<id>${ID}|[+-]?\d+(?:\.\d+)?)${LABEL}$`,
  'diu',
);
const STYLE = new RegExp(String.raw`^style\s+(?<ids>${IDS})\s+(?<look>[\w-]+\s*:.+)$`, 'diu');
const [RADIUS, LINE] = [120, 20];
const NAME = /^(?!(?:set|union|text|style|title|venn)$)[a-z_][\w-]{0,24}$/iu;

type Area = {
  readonly at: number;
  readonly ids: readonly string[];
  readonly label: string;
  readonly size: number | undefined;
};
type Note = {
  readonly at: number;
  readonly key: string;
  readonly label: string;
  readonly ids: readonly string[];
  readonly area: string;
};
const keyOf = (ids: readonly string[]): string => ids.toSorted().join('\n');
const refsIn = ({ words, at }: Found): { name: string; at: Range }[] =>
  words['ids'] === undefined
    ? []
    : listIn(words['ids'], at('ids')).map(({ said, at: place }) => ({
        name: unquoted(said),
        at: place,
      }));
const mean = (points: readonly Point[]): Point => ({
  x: points.reduce((sum, { x }) => sum + x, 0) / Math.max(1, points.length),
  y: points.reduce((sum, { y }) => sum + y, 0) / Math.max(1, points.length),
});

/** The middle and the size of each circle. Those that have something in common lie over each other. */
function circlesOf(
  sets: readonly Area[],
  unions: readonly Area[],
): Map<string, Point & { r: number }> {
  const most = Math.max(...sets.map(({ size }) => size ?? 10), 0);
  const sizes = sets.map(
    ({ size }) =>
      RADIUS * Math.max(0.45, Math.sqrt(Math.max(0, size ?? 10) / (most === 0 ? 1 : most))),
  );
  const areJoined = unions.length > 0;
  if (sets.length === 2) {
    const [a = 0, b = 0] = sizes;
    const apart = areJoined ? a + b - 0.75 * Math.min(a, b) : a + b + 20;
    return new Map(
      sets.map(({ ids: [id = ''] }, i) => [
        id,
        i === 0 ? { x: 0, y: 0, r: a } : { x: apart, y: 0, r: b },
      ]),
    );
  }
  const largest = Math.max(...sizes, 0);
  const share = areJoined ? 1.15 : 2.15;
  const ring = sets.length < 2 ? 0 : (largest * share) / 2 / Math.sin(Math.PI / sets.length);
  return new Map(
    sets.map(({ ids: [id = ''] }, i) => {
      const turn =
        (i / sets.length) * 2 * Math.PI - (sets.length === 3 ? (5 * Math.PI) / 6 : Math.PI / 2);
      return [id, { x: ring * Math.cos(turn), y: ring * Math.sin(turn), r: sizes[i] ?? RADIUS }];
    }),
  );
}

/** The place with the most room that only these circles have in common. */
function middleOfCommon(
  circles: ReadonlyMap<string, Point & { r: number }>,
  ids: readonly string[],
): Point | undefined {
  const own = [...circles].filter(([id]) => ids.includes(id)).map(([, one]) => one);
  const [least] = own.toSorted((a, b) => a.r - b.r);
  if (least === undefined) return undefined;
  const roomAt = ({ x, y }: Point): number =>
    Math.min(
      ...[...circles].map(([id, one]) => {
        const inside = one.r - Math.hypot(x - one.x, y - one.y);
        return ids.includes(id) ? inside : -inside;
      }),
    );
  const steps = Array.from({ length: 41 }, (_, i) => (i / 20 - 1) * least.r);
  const best = steps
    .flatMap((x) => steps.map((y): Point => ({ x: least.x + x, y: least.y + y })))
    .map((point) => ({ point, room: roomAt(point) }))
    .reduce((a, b) => (b.room > a.room + 1e-6 ? b : a));
  return best.room > 0 ? best.point : undefined;
}

export const VENN: Kind = {
  header: /^venn(?:-beta)?\b/iu,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(text, /^venn(?:-beta)?(?![\w-])/iu);
    const sheet = sheetFor(home);
    const { draw, things, measure } = sheet;
    const says: Statement[] = [{ at: head.at }];
    const [sets, unions, notes]: [Area[], Area[], Note[]] = [[], [], []];
    const known = new Set<string>();
    const worn = classes();
    let title: Title | undefined;
    let last: Area | undefined;
    lines.forEach((line) => {
      const named = titleIn(line, says);
      if (named !== undefined) {
        title = { ...named, label: unquoted(named.label) };
        return;
      }
      const area = foundIn(line, AREA);
      if (area !== undefined) {
        const refs = refsIn(area);
        const ids = refs.map(({ name }) => name);
        const isSet = area.words['word']?.toLowerCase() === 'set';
        if (
          isSet
            ? ids.length !== 1 || known.has(ids[0] ?? '')
            : ids.length < 2 || !ids.every((id) => known.has(id))
        )
          throw wrong(line);
        const [, end] = area.at('ids');
        const place: Range = area.words['label'] === undefined ? [end, end] : area.at('label');
        const label = area.words['label'] === undefined ? '' : outOfBrackets(area.words['label']);
        const size = area.words['size'] === undefined ? undefined : Number(area.words['size']);
        last = { at: says.length, ids, label, size };
        (isSet ? sets : unions).push(last);
        if (isSet) known.add(ids[0] ?? '');
        says.push({
          at: line.at,
          words: { label: place },
          ...(isSet ? { isNode: true, name: ids[0], id: keyOf(ids) } : { refs, least: 2 }),
        });
        return;
      }
      const note = foundIn(line, TEXT);
      if (note !== undefined) {
        const refs = refsIn(note);
        const own = refs.length === 0 ? last?.ids : refs.map(({ name }) => name);
        if (own === undefined || !own.every((id) => known.has(id))) throw wrong(line);
        const id = unquoted(note.words['id'] ?? '');
        const [, end] = note.at('id');
        const place: Range = note.words['label'] === undefined ? [end, end] : note.at('label');
        const label = note.words['label'] === undefined ? id : outOfBrackets(note.words['label']);
        notes.push({
          at: says.length,
          key: `${keyOf(own)}\n: ${id}`,
          label,
          ids: own,
          area: keyOf(own),
        });
        // One that stands below its set goes with it
        const [outer] =
          refs.length === 0
            ? own.map((name) => ({ name, at: [line.at[0], line.at[0]] as const }))
            : [];
        says.push({
          at: line.at,
          words: { label: place },
          refs: outer === undefined ? refs : own.map((name) => ({ name, at: outer.at })),
          least: own.length,
        });
        return;
      }
      const style = foundIn(line, STYLE);
      if (style === undefined) throw wrong(line);
      const refs = refsIn(style);
      worn.read(
        `style ${keyOf(refs.map(({ name }) => name)).replaceAll(/\s/gu, '_')} ${style.words['look'] ?? ''}`,
      );
      says.push({ at: line.at, refs, least: refs.length });
    });

    const circles = circlesOf(sets, unions);
    const all = [...circles.values()];
    const [left, up] = [
      Math.min(0, ...all.map(({ x, r }) => x - r)),
      Math.min(0, ...all.map(({ y, r }) => y - r)),
    ];
    const width = Math.max(0, ...all.map(({ x, r }) => x + r)) - left;
    const { top, shape } = titled(sheet, title?.label, width);
    if (shape !== undefined) shows(says, title?.at, shape.id);
    const looks = worn.looksOf(
      [...sets, ...unions].map(({ ids }) => keyOf(ids).replaceAll(/\s/gu, '_')),
    );
    const lookFor = (ids: readonly string[]) => looks.get(keyOf(ids).replaceAll(/\s/gu, '_'));
    sets.forEach(({ at, ids: [id = ''] }, i) => {
      const { x, y, r } = circles.get(id) ?? { x: 0, y: 0, r: RADIUS };
      const { fill, stroke } = colorsAt(i);
      const box = { x: x - r - left, y: top + y - r - up, width: 2 * r, height: 2 * r };
      const drawn = draw(id, 'ellipse', box, '', { look: { fill, stroke, ...lookFor([id]) } });
      // Where they lie over each other, both can be seen
      things[things.length - 1] = { ...drawn, look: { ...drawn.look, opacity: 0.6 } };
      shows(says, at, drawn.id);
    });
    /** Where the names of an area begin: away from those that have no part in it. */
    const spotOf = (ids: readonly string[]): Point => {
      const free = ids.length < 2 ? undefined : middleOfCommon(circles, ids);
      if (free !== undefined) return { x: free.x - left, y: top + free.y - up };
      const inside = [...circles].filter(([id]) => ids.includes(id)).map(([, one]) => one);
      const others = [...circles].filter(([id]) => !ids.includes(id)).map(([, one]) => one);
      const own = mean(inside);
      if (others.length === 0) return { x: own.x - left, y: top + own.y - up };
      const [away, r] = [mean(others), Math.min(...inside.map((one) => one.r))];
      const far = Math.hypot(own.x - away.x, own.y - away.y);
      const by = (r * (inside.length === 1 ? 0.35 : 0.3)) / (far === 0 ? 1 : far);
      return {
        x: own.x + (own.x - away.x) * by - left,
        y: top + own.y + (own.y - away.y) * by - up,
      };
    };
    const areas = [...sets, ...unions];
    const isSaid = new Set(areas.map(({ ids }) => keyOf(ids)));
    // Words can lie where sets meet, although no union says that they do
    const unsaid = new Map(
      notes.filter(({ area }) => !isSaid.has(area)).map(({ ids, area }) => [area, ids]),
    );
    const others = [...unsaid.values()].map((ids) => ({ at: undefined, ids, label: '' }));
    [...areas, ...others].forEach(({ at, ids, label }) => {
      const isSet = ids.length === 1;
      const spot = spotOf(ids);
      const own = notes.filter(({ area }) => area === keyOf(ids));
      const wide = isSet ? RADIUS : RADIUS * 0.75;
      const shown = isSet && label === '' ? (ids[0] ?? '') : label;
      const high = Math.max(
        LINE,
        highFor(measure, shown === '' ? ' ' : shown, wide, { bold: true }) + 4,
      );
      let y = spot.y - (high + own.length * LINE) / 2;
      if (shown !== '' || (!isSet && at !== undefined)) {
        const drawn = draw(
          `label ${keyOf(ids)}`,
          'text',
          { x: spot.x - wide / 2, y, width: wide, height: high },
          shown,
          {
            look: { ...NO_LOOK, color: lookFor(ids)?.color ?? '#1f2937' },
            text: { bold: true, align: 'center', valign: 'middle' },
          },
        );
        if (!isSet) shows(says, at, drawn.id);
      }
      y += high;
      own.forEach((note) => {
        const box = { x: spot.x - wide / 2, y, width: wide, height: LINE };
        const drawn = draw(`text ${note.key}`, 'text', box, note.label, {
          look: { ...NO_LOOK, color: '#374151' },
          text: { size: 11, align: 'center', valign: 'middle', wraps: false },
        });
        shows(says, note.at, drawn.id);
        y += LINE;
      });
    });
    return { things, says };
  },
  valuesOf(thing, side) {
    const own =
      thing.kind === 'shape' && thing.shape === 'ellipse'
        ? side.named(`label ${thing.told?.key ?? ''}`)
        : thing;
    return { title: labelIn(thing), label: own === undefined ? '' : labelIn(own) };
  },
  write(field, value) {
    if (field === 'title') return titleSaid(value);
    if (field === 'label') return value === '' ? '' : inBrackets(value.replaceAll('\n', ' '));
    return NAME.test(value) ? value : quoted(value);
  },
  isName: (name) => NAME.test(name),
  anew: ({ thing, label, name }) =>
    thing.kind === 'shape' && thing.shape === 'ellipse'
      ? `set ${name}${label === '' || label === name ? '' : inBrackets(label)}`
      : undefined,
  isPlotted: true,
};
