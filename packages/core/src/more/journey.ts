/** User journeys: `Make tea: 5: Me, Cat`. How somebody feels is a number that stands higher the better it is. */
import type { Color } from '../brands';
import { TEXT_LOOK, type Shape } from '../model';
import { labelOf } from '../written/words';
import { cardHigh, columnOn, GAP, PAD } from './board';
import type { Kind, Statement } from './kind';
import { counted, foundIn, linesOf } from './lines';
import { openWords } from './saidWords';
import { colorsAt, NO_LOOK, sheetFor, titled } from './sheet';
import { labelIn, type Side } from './side';

const TITLE = /^title\s+(?<label>\S.*)$/diu;
const SECTION = /^section\s+(?<label>[^:]+)$/diu;
const TASK = /^(?<label>[^:]+):\s*(?<score>-?\d+(?:\.\d+)?)?\s*(?::(?<people>.*))?$/du;
const COMMENT = /#(?!\w+;)[^\n]*$/u;
const word = openWords(/[:;]/gu);
const [CARD, HEAD, FACE] = [130, 30, 28];
/** From one number to the next one. */
const STEP = 24;
const [LEAST, MOST] = [0, 5];
const FACES: readonly Color[] = ['#f5b5ba', '#f8c9a8', '#fbe0a3', '#f4f0a8', '#cfe8b0', '#a9dcb4'];
/** How far the best one stands below the card. */
const BELOW = 16;

type Task = {
  readonly at: number;
  readonly key: string;
  readonly label: string;
  readonly score: number;
  readonly people: string;
};
type Section = {
  readonly at: number | undefined;
  readonly key: string;
  readonly label: string;
  readonly tasks: Task[];
};

const partOf = (card: Shape, side: Side, name: string): Shape | undefined =>
  side.family.within
    .get(card.id)
    ?.find((one): one is Shape => one.kind === 'shape' && one.told?.key?.startsWith(name) === true);
/** What is written on the face, or where it was put. */
function scoreOf(card: Shape, side: Side): string | undefined {
  const face = partOf(card, side, 'score ');
  if (face === undefined) return undefined;
  const place = MOST - (face.box.y - card.box.height - BELOW) / STEP;
  const written = labelIn(face);
  // It always stands on a step, until somebody moves it
  const isOnStep = Math.abs(place - Math.round(place)) * STEP <= 1;
  if (isOnStep && /^[0-5](?:\.\d+)?$/u.test(written)) return written;
  return String(Math.min(MOST, Math.max(LEAST, Math.round(place))));
}

export const JOURNEY: Kind = {
  header: /^journey\b/iu,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(text, /^journey\b/iu);
    const sheet = sheetFor(home);
    const { draw, things } = sheet;
    const says: Statement[] = [{ at: head.at }];
    const sections: Section[] = [];
    const nameOf = counted();
    let title: { at: number; label: string } | undefined;
    lines.forEach((whole) => {
      const clean = whole.said
        .replace(COMMENT, '')
        .replace(/(?<!#\w+);$/u, '')
        .trimEnd();
      if (clean === '') return;
      const line = {
        ...whole,
        said: clean,
        at: [whole.at[0], whole.at[0] + clean.length] as const,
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
        sections.push({ at: says.length, label, key: nameOf(`section ${label}`), tasks: [] });
        says.push({ at: line.at, isNode: true, words: { label: section.at('label') } });
        return;
      }
      const task = foundIn(line, TASK);
      if (task === undefined) throw wrong(whole);
      if (sections.length === 0) sections.push({ at: undefined, label: '', key: '', tasks: [] });
      const { words, at } = task;
      const label = labelOf(words['label'] ?? '');
      sections.at(-1)?.tasks.push({
        at: says.length,
        key: nameOf(`task ${label}`),
        label,
        score: Math.min(MOST, Math.max(LEAST, Number(words['score'] ?? 0))),
        people: (words['people'] ?? '')
          .split(',')
          .map((one) => labelOf(one))
          .filter((one) => one !== '')
          .join(', '),
      });
      const people = words['people'] === undefined ? {} : { people: at('people') };
      const score = words['score'] === undefined ? {} : { score: at('score') };
      says.push({ at: line.at, isNode: true, words: { label: at('label'), ...score, ...people } });
    });
    const all = sections.flatMap(({ tasks }) => tasks);
    if (sections.length === 0) return { things, says };
    const high = Math.max(34, ...all.map(({ label }) => cardHigh(sheet, label, CARD)));
    const scale = BELOW + (MOST - LEAST) * STEP + FACE;
    const heads = sections.some(({ at }) => at !== undefined) ? HEAD : 0;
    const widthOf = ({ tasks, label }: Section): number =>
      Math.max(
        tasks.length * (CARD + GAP) - GAP,
        CARD,
        sheet.measure(label, { ...TEXT_LOOK, bold: true }),
      ) +
      2 * PAD;
    const total = sections.reduce((sum, section) => sum + widthOf(section) + GAP, -GAP);
    const { top, shape } = titled(sheet, title?.label, total);
    const tell = (at: number | undefined, id: string, parent?: Shape): void => {
      const own = says[at ?? -1];
      if (at !== undefined && own !== undefined) says[at] = { ...own, id, parent: parent?.id };
    };
    if (shape !== undefined) tell(title?.at, shape.id);
    const height = heads + high + scale + 34 + 2 * PAD;
    let x = 0;
    sections.forEach((section, i) => {
      const { fill, stroke } = colorsAt(i);
      const width = widthOf(section);
      const parent =
        section.at === undefined
          ? undefined
          : columnOn(sheet, section.key, { x, y: top, width, height }, section.label, {
              head: HEAD,
              look: { fill, stroke },
              body: '#ffffff',
            });
      if (parent !== undefined) tell(section.at, parent.id);
      section.tasks.forEach(({ at, key, label, score, people }, j) => {
        const box = {
          x: x + PAD + j * (CARD + GAP),
          y: top + heads + PAD,
          width: CARD,
          height: high,
        };
        const card = draw(key, 'rectangle', box, label, {
          look: { fill, stroke },
          parent,
          rounded: true,
        });
        tell(at, card.id, parent);
        const middle = box.x + CARD / 2;
        const first = box.y + high;
        const down = first + BELOW + (MOST - score) * STEP;
        const about = { parent: card } as const;
        draw(
          `score ${key}`,
          'ellipse',
          { x: middle - FACE / 2, y: down, width: FACE, height: FACE },
          String(score),
          {
            ...about,
            look: { fill: FACES[Math.round(score)], stroke: '#7b8794' },
            text: { bold: true },
          },
        );
        if (people !== '')
          draw(
            `people ${key}`,
            'text',
            { x: box.x, y: first + scale + 2, width: CARD, height: 30 },
            people,
            {
              ...about,
              look: NO_LOOK,
              text: { size: 11, color: '#44546a', align: 'center', valign: 'top' },
            },
          );
      });
      x += width + GAP;
    });
    return { things, says };
  },
  valuesOf(thing, side) {
    const label = { label: labelIn(thing) };
    if (thing.kind !== 'shape' || thing.container) return label;
    const [score, people] = [scoreOf(thing, side), partOf(thing, side, 'people ')];
    return {
      ...label,
      ...(score === undefined ? {} : { score }),
      people: people === undefined ? '' : labelIn(people).replaceAll(/\s*\n\s*/gu, ', '),
    };
  },
  write(field, value, old) {
    if (field === 'score') return value;
    if (field === 'people')
      return value
        .split(',')
        .map((one) => word(field, one.trim(), '') ?? '')
        .join(', ');
    return word(field, value, old);
  },
  order: (thing, side) => (thing.kind === 'shape' ? side.boxOf(thing).x : 0),
  anew({ thing, label, depth }) {
    if (label === '' || thing.kind !== 'shape' || thing.shape === 'text' || depth > 1)
      return undefined;
    const said = word('label', label, '') ?? '';
    if (thing.container) return depth === 0 ? `section ${said}` : undefined;
    return `${said}: 3`;
  },
  fits: (thing) => !thing.container,
  isPlotted: true,
};
