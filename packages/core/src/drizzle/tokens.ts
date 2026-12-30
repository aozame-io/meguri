/** The words and signs of TypeScript, as far as a schema needs them. Nothing of it is ever run. */
import { DiagramError } from '../file/error';

export type Token = {
  readonly kind: 'name' | 'text' | 'number' | 'template' | 'sign' | 'end';
  /** What it says: without the quotation marks, and with the letters that stand for others put in. */
  readonly text: string;
  readonly start: number;
  readonly end: number;
  /** What a comment right before it says. */
  readonly note?: string;
  readonly noteAt?: { readonly start: number; readonly end: number };
  /** Whether it is the first on its line. */
  readonly isFirst: boolean;
};

const SPACE = /(?:\s+|\/\/[^\n]*|\/\*(?<note>[\s\S]*?)\*\/)/uy;
const TOKEN =
  /(?<name>[\p{ID_Start}$_#@][\p{ID_Continue}$]*)|(?<number>\d[\w.]*)|(?<text>'(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*")|(?<sign>=>|\?\?|\?\.|\.\.\.|&&|\|\||[=!]==?|[^\s\w'"`])/uy;
const QUOTED = /'(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*"/uy;
/** A pattern can have quotation marks in it that close nothing. */
const PATTERN = /\/(?:[^/\\\n[]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\/[a-z]*/uy;

const ESCAPES: Readonly<Record<string, string>> = { n: '\n', t: '\t', r: '\r', b: '\b', 0: '\0' };
/** The letters that a text in quotation marks stands for. */
const unescaped = (text: string): string =>
  text.replaceAll(
    /\\(?:u\{(?<point>[\da-f]{1,6})\}|u(?<unit>[\da-f]{4})|x(?<byte>[\da-f]{2})|(?<one>[\s\S]))/giu,
    (_, point?: string, unit?: string, byte?: string, one?: string) => {
      const code = Number.parseInt(point ?? unit ?? byte ?? '', 16);
      if (Number.isNaN(code)) return one === '\n' ? '' : (ESCAPES[one ?? ''] ?? one ?? '');
      return code > 0x10_ff_ff ? '' : String.fromCodePoint(code);
    },
  );
export const notedIn = (comment: string): string =>
  comment
    .split('\n')
    .map((line) => line.replace(/^\s*\*+\s?/u, '').trim())
    .filter((line) => line !== '' && !line.startsWith('@'))
    .join(' ');
export const lineAt = (text: string, at: number): number =>
  (text.slice(0, at).match(/\n/gu)?.length ?? 0) + 1;

/** Where what is put into a text in backticks ends: the `}` for a `${` whose inside begins at `start`. */
function holeEnd(text: string, start: number): number {
  let depth = 0;
  // oxlint-disable-next-line no-restricted-syntax -- stops at the bracket that closes it, and steps over texts
  for (let i = start; i < text.length; i += 1) {
    const letter = text[i];
    if (letter === '`') i = templateEnd(text, i) - 1;
    else if (letter === "'" || letter === '"') {
      QUOTED.lastIndex = i;
      i += (QUOTED.exec(text)?.[0].length ?? 1) - 1;
    } else if (letter === '{') depth += 1;
    else if (letter === '}' && depth === 0) return i;
    else if (letter === '}') depth -= 1;
  }
  return text.length;
}
/** Where a text in backticks ends. */
function templateEnd(text: string, start: number): number {
  // oxlint-disable-next-line no-restricted-syntax -- stops where the text is closed, and steps over what is in it
  for (let i = start + 1; i < text.length; i += 1) {
    if (text[i] === '\\') i += 1;
    else if (text[i] === '`') return i + 1;
    else if (text.startsWith('${', i)) i = holeEnd(text, i + 2);
  }
  throw new DiagramError('a text in backticks has no end', { line: lineAt(text, start) });
}

/** A text in backticks: what stands between the places where something is put in, and what is put in there. */
export function partedAt(text: string): { parts: string[]; holes: string[] } {
  const parts: string[] = [];
  const holes: string[] = [];
  let from = 0;
  // oxlint-disable-next-line no-restricted-syntax -- steps over what is put in, which can have such signs in it as well
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '\\') i += 1;
    else if (text.startsWith('${', i)) {
      parts.push(unescaped(text.slice(from, i)));
      const end = holeEnd(text, i + 2);
      holes.push(text.slice(i + 2, end));
      i = end;
      from = end + 1;
    }
  }
  return { parts: [...parts, unescaped(text.slice(from))], holes };
}

export function tokensIn(text: string): Token[] {
  const tokens: Token[] = [];
  let at = 0;
  // oxlint-disable-next-line no-restricted-syntax -- each token begins where the one before it ends
  while (at <= text.length) {
    let note: string | undefined;
    let noteAt = { start: at, end: at };
    let isFirst = at === 0;
    // oxlint-disable-next-line no-restricted-syntax -- goes past all the space and comments that there are
    while (at < text.length) {
      SPACE.lastIndex = at;
      const space = SPACE.exec(text);
      if (space === null) break;
      isFirst ||= space[0].includes('\n');
      const said = space.groups?.['note'];
      if (said?.startsWith('*') === true) {
        note = notedIn(said);
        noteAt = { start: at, end: at + space[0].length };
      }
      at += space[0].length;
    }
    const start = at;
    const own = { isFirst, start, ...(note === undefined || note === '' ? {} : { note, noteAt }) };
    if (at >= text.length) {
      tokens.push({ ...own, kind: 'end', text: '', end: at });
      return tokens;
    }
    if (text[at] === '`') {
      at = templateEnd(text, at);
      tokens.push({ ...own, kind: 'template', text: text.slice(start + 1, at - 1), end: at });
      continue;
    }
    const { kind: before = 'sign', text: sign = '' } = tokens.at(-1) ?? {};
    PATTERN.lastIndex = at;
    // Behind a value the same sign divides
    const pattern = before === 'sign' && sign !== ')' && sign !== ']' ? PATTERN.exec(text) : null;
    if (pattern !== null) {
      at += pattern[0].length;
      tokens.push({ ...own, kind: 'sign', text: '/', end: at });
      continue;
    }
    TOKEN.lastIndex = at;
    const found = TOKEN.exec(text);
    if (found === null)
      throw new DiagramError('a text in quotation marks has no end', { line: lineAt(text, at) });
    at += found[0].length;
    const { name, number, text: quoted } = found.groups ?? {};
    const known = { name, number, text: quoted };
    const kind =
      (['name', 'number', 'text'] as const).find((one) => known[one] !== undefined) ?? 'sign';
    const said = kind === 'text' ? unescaped(found[0].slice(1, -1)) : found[0];
    tokens.push({ ...own, kind, text: said, end: at });
  }
  return tokens;
}
