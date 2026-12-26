/**
 * A flowchart of Mermaid as it is written: its statements one after another, each with the very letters that it has in
 * the text. flow.ts reads a sketch from it, and flowScribe.ts writes it anew when something in the drawing was changed.
 */
import { BRACKETS, SHAPES } from './flowForms';
import { bare, cannotRead, lineAt } from './lines';
import { directionOf, type Direction } from './sketch';
import { labelOf } from './words';

/** One place that names a node or a group: `A`, `A[Start]`, `A@{ shape: doc }:::hot`. */
export type Mention = {
  readonly id: string;
  /** What is written right behind the name about its form and text. */
  readonly dress: string;
  /** `:::hot` */
  readonly wears: string;
  readonly label?: string | undefined;
  readonly shape?: string | undefined;
  readonly flipped?: boolean | undefined;
  /** It says how a line moves, and is about no node. */
  readonly isAside?: boolean | undefined;
};
export type Link = {
  readonly raw: string;
  /** The text on it, as it is written, and where that stands in `raw`. */
  readonly text: string;
  readonly textAt: number;
  readonly start: string;
  readonly end: string;
  readonly isThick: boolean;
  readonly isDotted: boolean;
  readonly isHidden: boolean;
};
/** `gap` is all that stands before it since the end of the one before: line breaks, spaces, comments. */
type Written = { readonly gap: string; readonly raw: string };
export type Chain = Written & {
  readonly kind: 'chain';
  readonly lists: readonly (readonly Mention[])[];
  readonly links: readonly Link[];
};
export type Block = Written & {
  readonly kind: 'block';
  readonly id: string;
  readonly label: string;
  readonly items: readonly Item[];
  /** Left out where the text ends before it does. */
  readonly end: Written | undefined;
};
export type Item =
  | Chain
  | Block
  | (Written & { readonly kind: 'turn'; readonly to: Direction })
  /** `classDef`, `class` and `style`. */
  | (Written & { readonly kind: 'look' })
  | (Written & { readonly kind: 'linkStyle'; readonly which: string; readonly style: string })
  /** What is not drawn. */
  | (Written & { readonly kind: 'aside' });
export type FlowText = {
  /** All up to the first statement, but not the gap before that. */
  readonly head: string;
  readonly direction: Direction;
  readonly items: readonly Item[];
  readonly rest: string;
};

const ID = /[\p{L}\p{N}_$#*+!?/]+(?:[-.:](?=[\p{L}\p{N}_])[\p{L}\p{N}_]+)*/uy;
const WEARS = /:::(?<name>[\w-]+)/uy;
const PROPS = /@\{(?<props>(?:[^"}]|"[^"]*")*)\}/uy;
/** With the name of the line before it, `e1@-->`. */
const LINK =
  /(?:[\w-]+@(?=[<ox]?[-=~]))?(?<start>[<ox](?=[-=]))?(?:(?<hidden>~~~+)|--+(?<end>[->xo])|==+(?<thickEnd>[=>xo])|-\.+-(?<dotEnd>[>xo])?)/uy;
/** One with its text in the middle: `-- yes -->`. */
const TOLD =
  /(?:[\w-]+@(?=[<ox]?[-=]))?(?<start>[<ox](?=[-=]))?(?:--(?<text>[^\n]+?)--+(?<end>[->xo])|==(?<thick>[^\n]+?)==+(?<thickEnd>[=>xo])|-\.(?<dots>[^\n]+?)\.+-(?<dotEnd>[>xo])?)/uy;
const PIPED = /(?<before>\s*\|)(?<text>"[^"]*"|[^|]*)\|/uy;
const HEADS: Readonly<Record<string, string>> = {
  '<': 'classic',
  '>': 'classic',
  o: 'oval',
  x: 'cross',
};
const headOf = (sign: string | undefined): string => HEADS[sign ?? ''] ?? 'none';

type Groups = Readonly<Record<string, string | undefined>>;

/** Goes through the text from place to place. `whole` is the same with its comments. */
function reader(text: string, whole: string) {
  let at = 0;
  return {
    take(pattern: RegExp): Groups | undefined {
      pattern.lastIndex = at;
      const match = pattern.exec(text);
      if (match === null) return undefined;
      at = pattern.lastIndex;
      return { ...match.groups, whole: match[0] };
    },
    /** What stands between two signs. A text in quotes may have the second one in it. */
    between(open: string, close: string): string | undefined {
      if (!text.startsWith(open, at)) return undefined;
      const start = at + open.length;
      const quoted = /\s*"[^"]*"\s*/uy;
      quoted.lastIndex = start;
      const end = quoted.test(text) ? quoted.lastIndex : text.indexOf(close, start);
      if (end < 0 || !text.startsWith(close, end)) return undefined;
      const inner = text.slice(start, end);
      // Without quotes it ends with its line, and at the first bracket of its kind
      if (!inner.includes('"') && /[\n\]]/u.test(inner)) return undefined;
      at = end + close.length;
      return inner;
    },
    at: (): number => at,
    since: (start: number): string => whole.slice(start, at),
    isDone: (): boolean => at >= text.length,
    fail: (): Error => cannotRead(lineAt(text, at), text.slice(at).split('\n')[0] ?? ''),
  };
}
type Reader = ReturnType<typeof reader>;

const SPACE = /[^\S\n]*/uy;
const END = /[^\S\n]*(?:;|\n|$)\s*/uy;

/** `shape: rect, label: "Text"` */
function propsOf(props: string): Partial<Mention> {
  const values = new Map(
    [...props.matchAll(PROP)].map(({ groups }) => [
      groups?.['key'],
      groups?.['value']?.trim() ?? '',
    ]),
  );
  const label = values.get('label');
  const shape = SHAPES.get(labelOf(values.get('shape') ?? ''));
  // Those of a line say how it moves
  if (label === undefined && shape === undefined && !values.has('shape')) return { isAside: true };
  return {
    ...(label === undefined ? {} : { label: labelOf(label) }),
    ...(shape === undefined ? {} : { shape }),
  };
}
/** What stands in `@{ … }`, one after another. */
export const PROP = /(?<key>\w+)\s*:\s*(?<value>"[^"]*"|[^,\n]+)/gu;

function dressOf(from: Reader): Partial<Mention> {
  const props = from.take(PROPS)?.['props'];
  if (props !== undefined) return propsOf(props);
  // oxlint-disable-next-line no-restricted-syntax -- stops at the first pair of brackets that fits
  for (const { open, close, shape, flipped } of BRACKETS) {
    const label = from.between(open, close);
    if (label !== undefined) return { label: labelOf(label), shape, flipped };
  }
  return {};
}
function readMention(from: Reader): Mention | undefined {
  const id = from.take(ID)?.['whole'];
  if (id === undefined) return undefined;
  const start = from.at();
  const what = dressOf(from);
  const dress = from.since(start);
  return { id, dress, ...what, wears: from.take(WEARS)?.['whole'] ?? '' };
}
/** `A & B` */
function readList(from: Reader): Mention[] {
  const list: Mention[] = [];
  // oxlint-disable-next-line no-restricted-syntax -- reads on while there is one more after an &
  do {
    from.take(SPACE);
    const one = readMention(from);
    if (one === undefined) throw from.fail();
    list.push(one);
    from.take(SPACE);
  } while (from.take(/&/uy) !== undefined);
  return list;
}

function readLink(from: Reader): Link | undefined {
  const begin = from.at();
  const link = from.take(LINK) ?? from.take(TOLD);
  if (link === undefined) return undefined;
  const { start, end, thickEnd, dotEnd, hidden, text, thick, dots, whole = '' } = link;
  const piped = from.take(PIPED);
  const before =
    piped === undefined
      ? (/^(?:[\w-]+@)?[<ox]?(?:--|==|-\.)/u.exec(whole)?.[0].length ?? 0)
      : whole.length + (piped['before']?.length ?? 0);
  return {
    raw: from.since(begin),
    text: piped?.['text'] ?? text ?? thick ?? dots ?? '',
    textAt: before,
    start: headOf(start),
    end: headOf(end ?? thickEnd ?? dotEnd),
    isThick: thickEnd !== undefined,
    isDotted: /^(?:[\w-]+@)?[<ox]?-\./u.test(whole),
    isHidden: hidden !== undefined,
  };
}

const HEADER = /\s*(?:flowchart(?:-elk)?|graph)\b[^\S\n]*(?<to>TB|TD|BT|LR|RL)?/uy;
const DIRECTION = /direction\s+(?<to>TB|TD|BT|LR|RL)\b/uy;
const GROUP = /subgraph(?:[^\S\n]+(?<title>(?:"[^"\n]*"|[^\n;"])*))?/uy;
const ABOUT_LOOKS = /(?:classDef|class|style)[^\S\n]+[^\n]*/uy;
const LINK_STYLE = /linkStyle\s+(?<which>default|[\d,\s]+?)\s+(?<style>[^\n;]+)/uy;
const PASSED = /(?:click|href|accTitle|accDescr)\b[^\n]*/uy;

type Told = Item extends infer One ? (One extends Item ? Omit<One, 'gap' | 'raw'> : never) : never;
function readChain(from: Reader): Told {
  const lists = [readList(from)];
  const links: Link[] = [];
  // oxlint-disable-next-line no-restricted-syntax -- reads on from link to link
  for (let link = readLink(from); link !== undefined; link = readLink(from)) {
    links.push(link);
    lists.push(readList(from));
  }
  return { kind: 'chain', lists, links };
}
function readOther(from: Reader): Told {
  const to = directionOf(from.take(DIRECTION)?.['to']);
  if (to !== undefined) return { kind: 'turn', to };
  if (from.take(ABOUT_LOOKS) !== undefined) return { kind: 'look' };
  const { which, style = '' } = from.take(LINK_STYLE) ?? {};
  if (which !== undefined) return { kind: 'linkStyle', which, style };
  return from.take(PASSED) === undefined ? readChain(from) : { kind: 'aside' };
}

type Open = Omit<Block, 'kind' | 'items' | 'end'> & { readonly items: Item[] };
export function parseFlow(whole: string): FlowText {
  const from = reader(bare(whole), whole);
  const direction = directionOf(from.take(HEADER)?.['to']) ?? 'down';
  const head = from.since(0);
  const top: Item[] = [];
  const open: Open[] = [];
  let count = 0;
  /** Where the last statement ended. */
  let last = from.at();
  from.take(END);

  const add = (item: Item): void => {
    (open.at(-1)?.items ?? top).push(item);
  };
  const close = (end: Block['end']): boolean => {
    const block = open.pop();
    if (block !== undefined) add({ ...block, kind: 'block', end });
    return block !== undefined;
  };
  const openGroup = (written: Written, title: string): void => {
    const found = /^(?<id>[^\s["]+)\s*(?:\[(?<label>.*)\])?$/u.exec(title.trim())?.groups;
    const id = found?.['id'] ?? labelOf(title);
    const label = labelOf(found?.['label'] ?? id);
    open.push({ ...written, id: id === '' ? `group ${String(count)}` : id, label, items: [] });
    count += 1;
  };
  const written = (start: number, gap: string): Written => {
    const raw = from.since(start).trimEnd();
    last = start + raw.length;
    return { gap, raw };
  };
  // oxlint-disable-next-line no-restricted-syntax -- reads on to the end of the text
  while (!from.isDone()) {
    const [start, gap] = [from.at(), from.since(last)];
    const group = from.take(GROUP);
    if (group !== undefined) openGroup(written(start, gap), group['title'] ?? '');
    else if (from.take(/end\b(?=[^\S\n]*(?:;|\n|$))/uy) === undefined) {
      const told = readOther(from);
      add({ ...told, ...written(start, gap) });
    } else if (!close(written(start, gap))) throw from.fail();
    if (from.take(END) === undefined) throw from.fail();
  }
  const rest = from.since(last);
  // oxlint-disable-next-line no-restricted-syntax -- closes one after another until none is open
  while (close(undefined));
  return { head, direction, items: top, rest };
}
