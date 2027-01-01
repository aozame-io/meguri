import { waitingFor } from './findings';
/** What was made of each requirement, up to the tests: the table that is handed in, and the same as a tree. */
import { resultOf, TESTS, type Item, type Kind } from './items';
import type { Project, Trace } from './project';
import type { ProjectWords } from './words';

/** What comes after the requirements, in this order. */
export const STEPS = ['BD', 'DD', ...TESTS] as const;
/** What names a requirement itself. The others come from a design. */
export const DIRECT: readonly Kind[] = ['BD', 'ST', 'AT'];

type Step = (typeof STEPS)[number];
type Counts = Readonly<Record<'ok' | 'ng' | 'held' | 'aside' | 'open', number>>;
export function resultsOf(items: readonly Item[]): Counts {
  const of = (wanted: ReturnType<typeof resultOf>): number =>
    items.filter((item) => resultOf(item) === wanted).length;
  const [ok, ng, held, aside] = [of('ok'), of('ng'), of('held'), of('aside')];
  // With those whose result is no word that is known
  return { ok, ng, held, aside, open: items.length - ok - ng - held - aside };
}

/** The gaps that are told of: a design, and a test of the whole. The others may well be empty. */
export const isGap = (kind: Kind, { found }: Trace): boolean =>
  (kind === 'BD' && found.BD === undefined) ||
  ((kind === 'ST' || kind === 'AT') && found.ST === undefined && found.AT === undefined);
const testsOf = ({ found }: Trace): readonly Item[] => TESTS.flatMap((kind) => found[kind] ?? []);

const counted = (name: string, count: number): readonly string[] =>
  count === 0 ? [] : [`${name} ${String(count)}`];
/**
 * What is still to be done for a requirement. Also a step that nobody has begun is: otherwise a table without any tests
 * would say that all is done.
 */
function leftOf(trace: Trace, words: ProjectWords): readonly string[] {
  const { ng, held, open } = resultsOf(testsOf(trace));
  return [
    ...(isGap('BD', trace) ? [words.noDesign] : []),
    ...(isGap('ST', trace) ? [words.noTest] : []),
    ...counted('NG', ng),
    ...counted(words.held, held),
    ...counted(words.notRun, open),
  ];
}
export const isOpen = (trace: Trace): boolean => {
  const { ng, held, open } = resultsOf(testsOf(trace));
  return isGap('BD', trace) || isGap('ST', trace) || ng + held + open > 0;
};

type Tone = 'good' | 'warn' | 'bad';
type MatrixCell = { readonly text: string; readonly tone?: Tone };
export type Matrix = {
  /** How wide each column is, in letters. */
  readonly columns: readonly { readonly title: string; readonly width: number }[];
  readonly rows: readonly (readonly MatrixCell[])[];
};

const resultText = (item: Item, words: ProjectWords): string => {
  const said = item.row?.at('結果') ?? '';
  return said === '' ? words.notRun : said;
};
function toneOf(items: readonly Item[]): Tone | undefined {
  const { ok, ng, held, open } = resultsOf(items);
  if (ng > 0) return 'bad';
  return ok > 0 && held + open === 0 ? 'good' : undefined;
}
const toned = (text: string, tone: Tone | undefined): MatrixCell =>
  tone === undefined ? { text } : { text, tone };
const isTest = (kind: Step): boolean => TESTS.some((test) => test === kind);

/** With the numbers and the results of all that belongs to each requirement. */
export function matrixOf(project: Project, words: ProjectWords): Matrix {
  const { traces } = project;
  const waiting = new Set(waitingFor(project));
  const about = [
    { title: words.sort, name: '分類', width: 9 },
    { title: words.priority, name: '優先度', width: 9 },
  ].filter(({ name }) =>
    traces.some(({ requirement }) => (requirement.row?.at(name) ?? '') !== ''),
  );
  const stepCell = (kind: Step, trace: Trace): MatrixCell => {
    const items = trace.found[kind];
    if (items === undefined)
      return !waiting.has(kind) && isGap(kind, trace)
        ? { text: words.none, tone: 'warn' }
        : { text: '' };
    if (!isTest(kind))
      return { text: items.map(({ id, title }) => `${id} ${title}`.trim()).join('\n') };
    const text = items.map((item) => `${item.id} ${resultText(item, words)}`).join('\n');
    return toned(text, toneOf(items));
  };
  return {
    columns: [
      // Not the word that the tables of the project have: kept beside them, it is not read as one of them
      { title: `${words.requirement} ID`, width: 12 },
      { title: words.requirement, width: 40 },
      ...about.map(({ title, width }) => ({ title, width })),
      ...STEPS.map((kind) => ({
        title: waiting.has(kind) ? `${words.kinds[kind]} (${words.notBegun})` : words.kinds[kind],
        width: isTest(kind) ? 16 : 26,
      })),
      { title: words.left, width: 16 },
    ],
    rows: traces.map((trace) => {
      const { requirement } = trace;
      const left = leftOf(trace, words);
      const { ng } = resultsOf(testsOf(trace));
      const tone = ng > 0 ? 'bad' : left.length > 0 ? 'warn' : undefined;
      return [
        [{ text: requirement.id }, { text: requirement.title }],
        about.map(({ name }) => ({ text: requirement.row?.at(name) ?? '' })),
        STEPS.map((kind) => stepCell(kind, trace)),
        [toned(left.join('\n'), tone)],
      ].flat();
    }),
  };
}

const markdownCell = (text: string): string =>
  text.replaceAll(/[\\|<>]/gu, String.raw`\$&`).replaceAll(/\r\n?|\n/gu, '<br>');
const lineOf = (cells: readonly string[]): string => `| ${cells.join(' | ')} |\n`;
/** The same in Markdown. */
export function matrixText({ columns, rows }: Matrix): string {
  return [
    lineOf(columns.map(({ title }) => markdownCell(title))),
    lineOf(columns.map(() => '---')),
    ...rows.map((row) => lineOf(row.map(({ text }) => markdownCell(text)))),
  ].join('');
}

/** Everything that could be a sign of Mermaid, or of Markdown, is written by its number. */
const escaped = (text: string): string =>
  text.replaceAll(/[^\p{L}\p{N}\p{M} ]/gu, (sign) => `#${String(sign.codePointAt(0))};`);
/** So many letters go in a line of a box, and so many lines. */
const WIDE = 16;
const TALL = 2;
/** A name in lines. They are broken where there is a space, if there is one. */
function linesOf(text: string): readonly string[] {
  const pieces = text.replaceAll(/\s+/gu, ' ').trim();
  const lines =
    pieces.match(new RegExp(`.{1,${String(WIDE)}}(?: |$)|.{1,${String(WIDE)}}`, 'gu')) ?? [];
  return lines.slice(0, TALL).map((line, i) => {
    const isCut = i === TALL - 1 && lines.length > TALL;
    return isCut ? `${line.trim()}…` : line.trim();
  });
}
const COLORS = {
  plain: 'fill:#ffffff,stroke:#8a8f99',
  root: 'fill:#eef0f8,stroke:#4a4fa8',
  good: 'fill:#e2f4e4,stroke:#4d8a55',
  warn: 'fill:#fdebd3,stroke:#b57a22,stroke-dasharray:4 3',
  bad: 'fill:#fbdedc,stroke:#b5423b',
};

export type Tree = {
  /** A flowchart of Mermaid. */
  readonly text: string;
  /** What each box of it stands for, by the name it has there. */
  readonly items: ReadonlyMap<string, Item>;
};
/** From a requirement over its designs to the tests. What comes from two of them is there once, with a line from each. */
export function treeOf(project: Project, trace: Trace, words: ProjectWords): Tree {
  const { requirement, found } = trace;
  const waiting = new Set(waitingFor(project));
  const box = (key: string, lines: readonly string[], look: keyof typeof COLORS): string =>
    `  ${key}["${lines.map(escaped).join('<br>')}"]:::${look}`;
  // The second one with a number is told of elsewhere
  const own = new Map(
    STEPS.flatMap((kind) => found[kind] ?? [])
      .toReversed()
      .map((item) => [item.id, item]),
  );
  const all = [requirement, ...[...own.values()].toReversed()];
  const keys = new Map(all.map(({ id }, i) => [id, `n${String(i)}`]));
  const boxes = all.flatMap((item, i) => {
    const key = `n${String(i)}`;
    const isTried = TESTS.some((test) => test === item.kind);
    const head = isTried ? `${item.id} ${resultText(item, words)}` : item.id;
    const look = i === 0 ? 'root' : isTried ? (toneOf([item]) ?? 'plain') : 'plain';
    const leads = item.from.flatMap((id) => {
      const from = keys.get(id);
      return i === 0 || from === undefined || from === key ? [] : [`  ${from} --> ${key}`];
    });
    return [box(key, [head, ...linesOf(item.title)], look), ...leads];
  });
  const gaps = [
    ...(isGap('BD', trace) && !waiting.has('BD') ? [words.noDesign] : []),
    ...(isGap('ST', trace) && !(waiting.has('ST') && waiting.has('AT')) ? [words.noTest] : []),
  ].flatMap((gap, i) => [box(`g${String(i)}`, [gap], 'warn'), `  n0 --> g${String(i)}`]);
  const looks = Object.entries(COLORS).map(([name, look]) => `  classDef ${name} ${look}`);
  return {
    text: `${['flowchart LR', ...boxes, ...gaps, ...looks].join('\n')}\n`,
    items: new Map(all.map((item, i) => [`n${String(i)}`, item])),
  };
}
