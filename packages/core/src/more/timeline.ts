/** Lines of time: `2004 : Facebook : Google`. Periods stand side by side, with what happened in them below. */
import { TEXT_LOOK, type Shape, type Thing } from '../model';
import { labelOf } from '../written/words';
import { cardHigh, COLUMN, columnOn, GAP, headHigh, PAD } from './board';
import type { Kind, Statement } from './kind';
import { counted, foundIn, linesOf } from './lines';
import { openWords } from './saidWords';
import { colorsAt, sheetFor, titled } from './sheet';
import { labelIn } from './side';

const HEADER = /^timeline(?:[^\S\n]+(?:LR|TD))?(?!\S)/iu;
const TITLE = /^title\s+(?<label>\S.*)$/diu;
const SECTION = /^section\s+(?<label>[^:]+)$/diu;
/** Where the text of a line ends: `#` begins a comment, but in `#35;` it does not. */
const COMMENT = /#(?!\w+;)[^\n]*$/u;
const EVENT = /:(?=\s)(?<label>(?:[^:]|:(?!\s))+)/gu;
const word = openWords(/[:;]/gu);
const said = (label: string): string => word('label', label, '') ?? '';
const SECTION_HEAD = 30;

type Event = { readonly at: number; readonly label: string; readonly key: string };
type Period = Event & { readonly events: Event[] };
type Section = {
  readonly at: number | undefined;
  readonly label: string;
  readonly key: string;
  readonly periods: Period[];
};

const isSection = (thing: Thing | undefined): boolean =>
  thing?.told?.key?.startsWith('section ') === true;

const isEvent = (thing: Thing): boolean => thing.told?.key?.startsWith('event ') === true;

export const TIMELINE: Kind = {
  header: /^timeline\b/iu,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(text, HEADER);
    const sheet = sheetFor(home);
    const { draw, things, measure } = sheet;
    const says: Statement[] = [{ at: head.at }];
    const sections: Section[] = [];
    const nameOf = counted();
    let title: { at: number; label: string } | undefined;
    lines.forEach((whole) => {
      const text1 = whole.said.replace(COMMENT, '').trimEnd();
      if (text1 === '') return;
      const line = {
        ...whole,
        said: text1,
        at: [whole.at[0], whole.at[0] + text1.length] as const,
      };
      const named = foundIn(line, TITLE);
      if (named !== undefined) {
        title = { at: says.length, label: labelOf(named.words['label'] ?? '') };
        says.push({ at: line.at, words: { label: named.at('label') } });
        return;
      }
      const section = foundIn(line, SECTION);
      if (section !== undefined) {
        const label = labelOf(section.words['label'] ?? '');
        sections.push({ at: says.length, label, key: nameOf(`section ${label}`), periods: [] });
        says.push({ at: line.at, isNode: true, words: { label: section.at('label') } });
        return;
      }
      const events = [...text1.matchAll(EVENT)];
      const own = text1.slice(0, events[0]?.index ?? text1.length);
      if (own.includes(':')) throw wrong(whole);
      if (sections.length === 0) sections.push({ at: undefined, label: '', key: '', periods: [] });
      const periods = sections.at(-1)?.periods ?? [];
      const [start] = line.at;
      if (own.trim() !== '') {
        const label = labelOf(own);
        const at = [start, start + own.trimEnd().length] as const;
        periods.push({ at: says.length, label, key: nameOf(`period ${label}`), events: [] });
        says.push({ at, isNode: true, words: { label: at } });
      }
      const period = periods.at(-1);
      if (period === undefined) throw wrong(whole);
      events.forEach(({ 0: part, index, groups }) => {
        const from = start + index;
        const label = groups?.['label'] ?? '';
        const first = from + part.length - label.trimStart().length;
        const at = [first, first + label.trim().length] as const;
        period.events.push({
          at: says.length,
          label: labelOf(label),
          key: nameOf(`event ${period.key} ${labelOf(label)}`),
        });
        says.push({ at: [from, at[1]], isNode: true, words: { label: at } });
      });
    });

    const isDown = /TD/iu.test(head.said);
    const all = sections.flatMap(({ periods }) => periods);
    if (sections.length === 0) return { things, says };
    const inner = COLUMN - 2 * PAD;
    const sizes = new Map(
      all.map((period) => {
        const highs = period.events.map(({ label }) => cardHigh(sheet, label, inner));
        const top = headHigh(sheet, period.label, COLUMN);
        return [period, { top, highs }] as const;
      }),
    );
    const tops = Math.max(0, ...[...sizes.values()].map(({ top }) => top));
    const highest = Math.max(
      40,
      ...[...sizes.values()].map(({ highs }) =>
        highs.reduce((sum, high) => sum + high + GAP, 2 * PAD - GAP),
      ),
    );
    const most = Math.max(1, ...all.map(({ events }) => events.length));
    const wide = isDown ? most * (inner + GAP) - GAP + 2 * PAD : COLUMN;
    const highOf = (period: Period): number => {
      const { top, highs } = sizes.get(period) ?? { top: 0, highs: [] };
      return isDown ? top + Math.max(34, ...highs) + 2 * PAD : tops + highest;
    };
    const hasSections = sections.some(({ at }) => at !== undefined);
    const edge = hasSections ? PAD : 0;
    const widthOf = ({ periods, label }: Section): number =>
      Math.max(
        isDown ? wide : periods.length * (wide + GAP) - GAP,
        measure(label, { ...TEXT_LOOK, bold: true }) + 16,
        wide,
      ) +
      2 * edge;
    const heads = hasSections ? SECTION_HEAD : 0;
    const total = isDown
      ? Math.max(...sections.map(widthOf))
      : sections.reduce((sum, section) => sum + widthOf(section) + GAP, -GAP);
    const { top, shape } = titled(sheet, title?.label, total);
    const tell = (at: number | undefined, id: string, parent?: Shape): void => {
      const own = says[at ?? -1];
      if (at !== undefined && own !== undefined) says[at] = { ...own, id, parent: parent?.id };
    };
    if (shape !== undefined) tell(title?.at, shape.id);
    let [x, y, count] = [0, top, 0];
    sections.forEach((section, i) => {
      const width = isDown ? total : widthOf(section);
      const long = section.periods.reduce((sum, period) => sum + highOf(period) + GAP, -GAP);
      const height = heads + (isDown ? Math.max(40, long) : tops + highest) + 2 * edge;
      const parent =
        section.at === undefined
          ? undefined
          : columnOn(sheet, section.key, { x, y, width, height }, section.label, {
              head: SECTION_HEAD,
              look: { fill: '#e8edf4', stroke: '#b9c6d8' },
              body: '#fbfcfe',
            });
      if (parent !== undefined) tell(section.at, parent.id);
      let [left, down] = [x + edge, y + heads + edge];
      section.periods.forEach((period) => {
        // All of a section have one color, and without sections each has its own
        const { fill, stroke } = colorsAt(hasSections ? i : count);
        count += 1;
        const { top: own, highs } = sizes.get(period) ?? { top: 0, highs: [] };
        const head1 = isDown ? own : tops;
        const box = { x: left, y: down, width: wide, height: highOf(period) };
        const column = columnOn(sheet, period.key, box, period.label, {
          head: head1,
          look: { fill, stroke },
          body: '#ffffff',
          parent,
        });
        tell(period.at, column.id, parent);
        let [cardX, cardY] = [left + PAD, down + head1 + PAD];
        period.events.forEach(({ at, key, label }, j) => {
          const height1 = isDown ? Math.max(34, ...highs) : (highs[j] ?? 34);
          const card = { x: cardX, y: cardY, width: inner, height: height1 };
          tell(
            at,
            draw(key, 'rectangle', card, label, {
              look: { fill: '#ffffff', stroke },
              parent: column,
              rounded: true,
            }).id,
            column,
          );
          if (isDown) cardX += inner + GAP;
          else cardY += height1 + GAP;
        });
        if (isDown) down += highOf(period) + GAP;
        else left += wide + GAP;
      });
      if (isDown) y += height + GAP;
      else x += width + GAP;
    });
    return { things, says };
  },
  write: word,
  order(thing, side, text) {
    if (thing.kind !== 'shape') return 0;
    const { x, y } = side.boxOf(thing);
    const isDown = /^\s*timeline[^\S\n]+TD\b/imu.test(text);
    return thing.container === isDown ? y : x;
  },
  anew({ thing, label, depth, parent }) {
    if (label === '' || thing.kind !== 'shape' || thing.shape === 'text') return undefined;
    if (depth === 0 || isSection(parent)) return said(label);
    return depth <= 2 && !thing.container ? `: ${said(label)}` : undefined;
  },
  fits(thing, home) {
    if (isSection(home)) return !isSection(thing) && !isEvent(thing);
    // A period lies in no other one
    return isEvent(thing) || thing.told?.key === undefined;
  },
  isInline: (parent) => parent !== undefined && !isSection(parent),
  valuesOf: (thing) => ({ label: labelIn(thing) }),
  isPlotted: true,
};
