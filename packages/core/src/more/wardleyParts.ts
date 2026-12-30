/** What a Wardley map says about its parts: how they evolve, what pushes them, marks and lines. */
import type { Point } from '../canvas/geometry';
import { arrowOf } from '../looks';
import { NO_ARROW, type Shape } from '../model';
import type { Range, Statement } from './kind';
import { foundIn, type TextLine } from './lines';
import { NO_LOOK } from './sheet';
import { shows, unquoted } from './titles';
import type { EmptyMap, Sheet } from './wardleyMap';
import { ANNOTATION, EVOLVE, FORCE, LINK } from './wardleyText';

export type Spot = Point & { readonly shape: Shape };
export type Drawing = EmptyMap & {
  readonly sheet: Sheet;
  readonly says: Statement[];
  readonly spots: ReadonlyMap<string, Spot>;
  /** What is drawn when all parts have their places. */
  readonly later: (() => void)[];
  readonly nameOf: (name: string) => string;
  readonly dot: (key: string, at: Point, label: string, look: Parameters<Sheet['draw']>[4]) => Spot;
  readonly wrong: (line: TextLine) => Error;
  /** Where the words of the marks stand, one below the other. */
  readonly list: Point;
  /** How many marks there are so far. */
  marks: number;
};
/** The words of one mark. */
export const MARK = { width: 220, height: 22 } as const;
const HEAVY = { none: NO_ARROW, arrow: arrowOf('classic', NO_ARROW) };

function tellEvolving(
  line: TextLine,
  { says, later, spots, spotOf, dot, nameOf, sheet, wrong }: Drawing,
): boolean {
  const evolve = foundIn(line, EVOLVE);
  if (evolve === undefined) return false;
  const name = unquoted(evolve.words['name'] ?? '');
  const at = says.length;
  says.push({
    at: line.at,
    refs: [{ at: evolve.at('name'), name }],
    least: 1,
    words: { far: evolve.at('far') },
  });
  later.push(() => {
    const from = spots.get(name);
    if (from === undefined) throw wrong(line);
    const to = dot(
      nameOf(`evolve ${name}`),
      { x: spotOf('0', evolve.words['far']).x, y: from.y },
      '',
      { look: { fill: '#ffffff', stroke: '#c0303d' } },
    );
    shows(says, at, to.shape.id);
    sheet.join(
      `way of ${name}`,
      from.shape,
      to.shape,
      '',
      { route: 'straight', start: NO_ARROW, end: HEAVY.arrow },
      { stroke: '#c0303d', dash: [4, 3] },
    );
  });
  return true;
}

function tellForce(line: TextLine, { says, spotOf, nameOf, sheet }: Drawing): boolean {
  const force = foundIn(line, FORCE);
  if (force === undefined) return false;
  const { word = '', name = '', seen, far } = force.words;
  const { x, y } = spotOf(seen, far);
  const isNote = word === 'note';
  const [width, height] = isNote ? [150, 40] : [130, 44];
  const drawn = sheet.draw(
    nameOf(`${word} ${unquoted(name)}`),
    isNote ? 'rectangle' : 'singleArrow',
    { x: x - width / 2, y: y - height / 2, width, height },
    unquoted(name),
    {
      look: isNote
        ? { fill: '#fff8db', stroke: '#e0c65a' }
        : {
            fill: word === 'accelerator' ? '#d8f0dc' : '#fadcdf',
            stroke: word === 'accelerator' ? '#1e7a3c' : '#c0303d',
          },
      text: { size: 11 },
      change: { flipX: word === 'deaccelerator' },
    },
  );
  says.push({
    id: drawn.id,
    at: line.at,
    isNode: true,
    words: { label: force.at('name'), seen: force.at('seen'), far: force.at('far') },
  });
  return true;
}

function tellMark(line: TextLine, drawing: Drawing): boolean {
  const { says, spotOf, nameOf, sheet, list } = drawing;
  const mark = foundIn(line, ANNOTATION);
  if (mark === undefined) return false;
  const own = nameOf(`mark ${mark.words['number'] ?? ''}`);
  const { number = '', seen, far, label = '' } = mark.words;
  const { x, y } = spotOf(seen, far);
  const drawn = sheet.draw(
    own,
    'ellipse',
    { x: x - 10, y: y - 10, width: 20, height: 20 },
    number,
    {
      look: { fill: '#ffffff', stroke: '#1f5fbf', color: '#1f5fbf' },
      text: { bold: true, size: 11, wraps: false },
    },
  );
  const beside = sheet.draw(
    `about ${own}`,
    'text',
    { x: list.x, y: list.y + drawing.marks * MARK.height, ...MARK },
    `${number}. ${unquoted(label)}`,
    {
      look: NO_LOOK,
      text: { align: 'left', valign: 'middle', wraps: false },
    },
  );
  drawing.marks += 1;
  says.push(
    {
      id: drawn.id,
      at: [line.at[0], mark.at('label')[0]],
      words: { seen: mark.at('seen'), far: mark.at('far') },
    },
    { id: beside.id, at: mark.at('label'), words: { label: mark.at('label') } },
  );
  return true;
}

function tellLink(line: TextLine, { says, later, spots, nameOf, sheet }: Drawing): boolean {
  const link = foundIn(line, LINK);
  if (link === undefined) return false;
  const { from = '', to = '', arrow = '', label = '', out = '', into = '' } = link.words;
  const at = says.length;
  const [, last] = line.at;
  const place: Range = label === '' ? [last, last] : link.at('label');
  says.push({ at: line.at, words: { from: link.at('from'), to: link.at('to'), label: place } });
  later.push(() => {
    const [a, b] = [spots.get(unquoted(from)), spots.get(unquoted(to))];
    // Somebody may be about to write what it goes to
    if (a === undefined || b === undefined) return;
    const flow = `${out}${arrow}${into}`;
    const isFlow = flow.includes('+');
    const shown =
      label.replace(/^;\s*/u, '') || (/'(?<own>[^']*)'/u.exec(arrow)?.groups?.['own'] ?? '');
    const change = {
      route: 'straight',
      start: isFlow && flow.includes('<') ? HEAVY.arrow : HEAVY.none,
      end: (isFlow && flow.includes('>')) || arrow === '-->' ? HEAVY.arrow : HEAVY.none,
    } as const;
    const line2 = sheet.join(
      nameOf(`${unquoted(from)} > ${unquoted(to)}`),
      a.shape,
      b.shape,
      unquoted(shown),
      change,
      {
        stroke: isFlow ? '#1f5fbf' : '#475569',
        ...(arrow === '-.->' ? { dash: [4, 3] } : {}),
      },
    );
    shows(says, at, line2.id);
  });
  return true;
}

/** Whether the line is one of them. */
export const tellRest = (line: TextLine, drawing: Drawing): boolean =>
  [tellEvolving, tellForce, tellMark, tellLink].some((tell) => tell(line, drawing));
