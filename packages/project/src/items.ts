/** What the files of a project say: the things in them that have a number, and which others they come from. */
import { dayIn } from './days';
import { rowsOf, type Row } from './table';
import { narrow } from './wide';

export type ProjectFile = { readonly path: string; readonly text: string };

/** What a number begins with says what the thing is. */
const KINDS = ['REQ', 'BD', 'DD', 'UT', 'IT', 'ST', 'AT', 'WBS', 'RV', 'IS'] as const;
export type Kind = (typeof KINDS)[number];
export const TESTS = ['UT', 'IT', 'ST', 'AT'] as const satisfies readonly Kind[];

const NUMBER = new RegExp(
  String.raw`(?<![\w-])(?<kind>${KINDS.join('|')})-\d+(?:-\d+)*(?![\w-])`,
  'gu',
);
/** The numbers in a text. */
export const numbersIn = (text: string): readonly string[] => [
  ...new Set(narrow(text).match(NUMBER)),
];
const kindOf = (id: string): Kind | undefined => KINDS.find((kind) => id.startsWith(`${kind}-`));

export type Item = {
  readonly id: string;
  readonly kind: Kind;
  readonly title: string;
  readonly path: string;
  /** From 1. */
  readonly line: number;
  /** The numbers of what it comes from, or what it is about. */
  readonly from: readonly string[];
  /** It was given up, and stays in the list so that its number is not used again. */
  readonly isDropped: boolean;
  /** Its row, for one of a table. */
  readonly row: Row | undefined;
};

const TITLES = ['要件', '確かめること', '作業', '指摘', '内容', '名前'];
const SOURCES = ['元', '対象', '関係'];
const DROPPED = new Set(['取り下げ', '廃止']);

function itemsInTable({ path, text }: ProjectFile): readonly Item[] {
  return rowsOf(text).flatMap((row) => {
    const [id] = numbersIn(row.at('番号'));
    const kind = id === undefined ? undefined : kindOf(id);
    if (id === undefined || kind === undefined) return [];
    const title = TITLES.map((name) => row.at(name)).find((one) => one !== '') ?? '';
    const from = SOURCES.flatMap((name) => numbersIn(row.at(name)));
    const isDropped = DROPPED.has(row.at('状態'));
    return [{ id, kind, title, path, line: row.line, from, isDropped, row }];
  });
}

/** Hints and code say nothing about the project. Their lines stay, so that the others keep their places. */
const ASIDE = /<!--[\s\S]*?-->|^(?<fence>`{3,}|~{3,})[\s\S]*?^\k<fence>[^\S\n]*$/gmu;
const HEADING = /^(?<marks>#{1,6})\s+(?<title>.*?)\s*#*$/u;
const SAID = /^\s*(?:[-*]\s+)?\**(?<word>元|状態)\**\s*[:：]\**\s*(?<said>.*?)\s*$/u;

type Said = {
  readonly items: readonly Item[];
  /** The lines that say what each of them comes from. */
  readonly sources: ReadonlyMap<Item['line'], readonly number[]>;
};
function saidInWords({ path, text }: ProjectFile): Said {
  const lines = text
    .replaceAll(/\r\n?/gu, '\n')
    .replaceAll(ASIDE, (aside) => aside.replaceAll(/[^\n]/gu, ''))
    .split('\n');
  const items: Item[] = [];
  const sources = new Map<number, readonly number[]>();
  /** How deep the heading of the last one is. */
  let depth = 0;
  let open = false;
  lines.forEach((said, i) => {
    const heading = HEADING.exec(said)?.groups;
    if (heading !== undefined) {
      const { marks = '', title = '' } = heading;
      const clean = narrow(title);
      const [id] = numbersIn(clean);
      const kind = id === undefined || !clean.startsWith(id) ? undefined : kindOf(id);
      if (id !== undefined && kind !== undefined) {
        const name = clean.slice(id.length).replace(/^[\s:.、-]+/u, '');
        const place = { path, line: i + 1, from: [], isDropped: false, row: undefined };
        items.push({ id, kind, title: name, ...place });
        depth = marks.length;
        open = true;
      } else if (marks.length <= depth) open = false;
      return;
    }
    const last = items.at(-1);
    const { word, said: about = '' } = SAID.exec(said)?.groups ?? {};
    if (!open || last === undefined || word === undefined) return;
    if (word === '元') sources.set(last.line, [...(sources.get(last.line) ?? []), i + 1]);
    items[items.length - 1] =
      word === '元'
        ? { ...last, from: [...last.from, ...numbersIn(about)] }
        : { ...last, isDropped: DROPPED.has(about) };
  });
  return { items, sources };
}
/** The lines of a text in which the one whose heading is at `line` says what it comes from, from 1. */
export const sourceLines = (text: string, line: number): readonly number[] =>
  saidInWords({ path: '', text }).sources.get(line) ?? [];

export const isTable = (path: string): boolean => /\.csv$/iu.test(path);
const isWords = (path: string): boolean => /\.mdx?$/iu.test(path);
export const itemsIn = (file: ProjectFile): readonly Item[] =>
  isTable(file.path) ? itemsInTable(file) : isWords(file.path) ? saidInWords(file).items : [];

export type Result = 'ok' | 'ng' | 'held' | 'open' | 'aside';
const RESULTS: ReadonlyMap<string, Result> = new Map([
  ['', 'open'],
  ['未実施', 'open'],
  ['OK', 'ok'],
  ['合格', 'ok'],
  ['NG', 'ng'],
  ['不合格', 'ng'],
  ['保留', 'held'],
  ['対象外', 'aside'],
]);
/** What came of a test. Nothing for a word that is none of ours. */
export const resultOf = ({ row }: Item): Result | undefined =>
  RESULTS.get(narrow(row?.at('結果') ?? '').toUpperCase());

const SETTLED = new Set(['完了', '確認済み', '対応不要', ...DROPPED]);
/** Whether nothing is left to do about a finding of a review, or an issue. */
export const isSettled = ({ row }: Item): boolean => SETTLED.has(row?.at('状態') ?? '');

export type Task = {
  readonly item: Item;
  readonly phase: string;
  readonly who: string;
  /** Days as `2027-01-31`. */
  readonly from: string | undefined;
  readonly to: string | undefined;
  readonly began: string | undefined;
  readonly ended: string | undefined;
  /** From 0 to 1. */
  readonly done: number;
  /** Where its document is, from the folder of the project. */
  readonly document: string;
};
export function taskOf(item: Item): Task {
  const at = (column: string): string => item.row?.at(column) ?? '';
  const ended = dayIn(at('実績終了'));
  const said = Number(narrow(at('進み')).replace('%', ''));
  const part = Number.isFinite(said) ? Math.min(Math.max(said / 100, 0), 1) : 0;
  return {
    item,
    phase: at('工程'),
    who: at('担当'),
    from: dayIn(at('予定開始')),
    to: dayIn(at('予定終了')),
    began: dayIn(at('実績開始')),
    ended,
    done: ended === undefined ? part : 1,
    document: at('成果物'),
  };
}
