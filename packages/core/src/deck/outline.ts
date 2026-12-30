/**
 * A talk that is written in Markdown, as a list of slides: what each says, and what is to be drawn on it. `---` ends a
 * slide, as in other programs for that; a text without one begins a slide at each large heading.
 */
import { lexer, type Token, type Tokens } from 'marked';

import { ENTITIES } from '../file/entities';
import { decoded } from '../file/xml';
import { withLineLooks, type LineLook } from '../lists';
import type { RichText, Run } from '../model';
import { joined } from '../runs';

export type Said = { readonly kind: 'text'; readonly text: RichText; readonly lines: number };
export type Drawn =
  /** The first row names the columns. */
  | { readonly kind: 'table'; readonly rows: readonly (readonly RichText[])[] }
  | { readonly kind: 'diagram'; readonly text: string }
  /** A page of the drawing (`#name`), or a file. */
  | { readonly kind: 'picture'; readonly address: string; readonly alt: string };
export type Part = Said | Drawn;
export type Told = {
  readonly title: RichText;
  /** 1 for `#`, 2 for `##`. Missing where there is no title. */
  readonly level: number | undefined;
  readonly parts: readonly Part[];
  /** What stands below headings of the third level, beside each other. */
  readonly columns: readonly { readonly title: RichText; readonly parts: readonly Part[] }[];
  readonly notes: string | undefined;
};
export type Outline = {
  readonly settings: ReadonlyMap<string, string>;
  readonly slides: readonly Told[];
};

const MONO = 'Courier New';
type Look = Omit<Run, 'text'>;
const unescaped = (text: string): string => decoded(text, ENTITIES);

const hasTokens = (token: Token): token is Token & { tokens: Token[] } =>
  'tokens' in token && Array.isArray(token.tokens);
function runsOf(tokens: readonly Token[], look: Look = {}): Run[] {
  return tokens.flatMap((token): Run[] => {
    const inner = (more: Look): Run[] =>
      runsOf(hasTokens(token) ? token.tokens : [], { ...look, ...more });
    switch (token.type) {
      case 'strong': {
        return inner({ bold: true });
      }
      case 'em': {
        return inner({ italic: true });
      }
      case 'del': {
        return inner({ strike: true });
      }
      case 'br': {
        return [{ ...look, text: '\n' }];
      }
      case 'codespan': {
        return [{ ...look, family: MONO, text: String(token.text) }];
      }
      case 'html': {
        return /^<br\s*\/?>$/iu.test(token.raw.trim()) ? [{ ...look, text: '\n' }] : [];
      }
      case 'image': {
        return [];
      }
      default: {
        if (hasTokens(token)) return inner({});
        return 'text' in token && typeof token.text === 'string'
          ? [{ ...look, text: unescaped(token.text).replaceAll('\n', ' ') }]
          : [];
      }
    }
  });
}

const isList = (token: Token): token is Tokens.List => token.type === 'list';
const isTable = (token: Token): token is Tokens.Table => token.type === 'table';
const isCode = (token: Token): token is Tokens.Code => token.type === 'code';
const isDiagram = (token: Token): token is Tokens.Code =>
  isCode(token) && /^(?:mermaid|plantuml|sql)\b/iu.test(token.lang ?? '');
const insideOf = (token: Token): readonly Token[] =>
  isList(token) ? token.items : hasTokens(token) ? token.tokens : [];

type Line = { readonly runs: readonly Run[]; readonly look: LineLook };
/** Between two points of a list, in pixels, so that each is seen as one. */
const APART = 10;
const BREAK: Run = { text: '\n' };
/** What a point says, each of its paragraphs on a line of its own. */
function pointRuns(tokens: readonly Token[], isQuote = false): Run[] {
  const blocks = tokens.flatMap((token): Run[][] => {
    // The points below are lines with signs of their own, but for those in a quote
    if (isList(token))
      return isQuote ? token.items.map(({ tokens: own }) => pointRuns(own, true)) : [];
    if (isTable(token) || isDiagram(token)) return [];
    if (isCode(token)) return [[{ text: token.text, family: MONO }]];
    if (token.type === 'blockquote') return [pointRuns(insideOf(token), true)];
    return [runsOf([token])];
  });
  return blocks
    .filter((runs) => runs.some(({ text }) => text.trim() !== ''))
    .flatMap((runs, i) => [i === 0 ? [] : [BREAK], runs].flat());
}
function listLines({ items, ordered }: Tokens.List, depth = 0): Line[] {
  return items.flatMap((item) => {
    const deeper = item.tokens.filter(isList);
    const done = item.task ? [{ text: item.checked === true ? '☑ ' : '☐ ' }] : [];
    return [
      {
        runs: [...done, ...pointRuns(item.tokens)],
        look: {
          list: ordered ? ('number' as const) : ('dot' as const),
          ...(depth > 0 && { depth }),
          above: depth > 0 ? APART / 2 : APART,
        },
      },
      ...deeper.flatMap((list) => listLines(list, depth + 1)),
    ];
  });
}
function textOf(lines: readonly Line[]): Said {
  const text = lines.flatMap(({ runs }, i) => (i === 0 ? runs : [{ text: '\n' }, ...runs]));
  const looks = lines.flatMap(({ runs, look }) => {
    const breaks =
      runs
        .map((run) => run.text)
        .join('')
        .replaceAll(/[^\n]/gu, '').length + 1;
    return Array.from({ length: breaks }, (_, i) =>
      i === 0 ? look : { ...look, list: undefined },
    );
  });
  return { kind: 'text', text: withLineLooks(joined(text), looks), lines: looks.length };
}
const isSaid = (part: Part | undefined): part is Said => part?.kind === 'text';
/** Texts that follow each other are one. */
const withPart = (parts: readonly Part[], next: Part): Part[] => {
  const last = parts.at(-1);
  if (!isSaid(last) || !isSaid(next)) return [...parts, next];
  const text = [...last.text, { text: '\n' }, ...next.text];
  return [...parts.slice(0, -1), { kind: 'text', text, lines: last.lines + next.lines }];
};

/** What stands in a text and is no text. */
const drawnIn = (tokens: readonly Token[]): Part[] =>
  tokens.flatMap((token): Part[] =>
    token.type === 'image'
      ? [{ kind: 'picture', address: String(token.href), alt: String(token.text) }]
      : isTable(token) || isDiagram(token)
        ? partsOf(token)
        : drawnIn(insideOf(token)),
  );
const paragraph = (tokens: readonly Token[], look: LineLook = {}): Part[] => {
  const runs = runsOf(tokens);
  const isEmpty = runs.every(({ text }) => text.trim() === '');
  return [
    ...(isEmpty ? [] : [textOf([{ runs, look: { above: APART, ...look } }])]),
    ...drawnIn(tokens),
  ];
};
const cellsOf = (row: readonly Tokens.TableCell[]): RichText[] =>
  row.map(({ tokens }) => runsOf(tokens));
function partsOf(token: Token): Part[] {
  if (isList(token)) return [textOf(listLines(token)), ...drawnIn([token])];
  if (token.type === 'blockquote') return insideOf(token).flatMap(partsOf);
  if (isDiagram(token)) return [{ kind: 'diagram', text: token.text }];
  if (isTable(token))
    return [{ kind: 'table', rows: [cellsOf(token.header), ...token.rows.map(cellsOf)] }];
  if (isCode(token)) {
    const lines = token.text.split('\n').map((line): Line => ({
      runs: [{ text: line, family: MONO }],
      look: {},
    }));
    return [textOf(lines)];
  }
  return token.type !== 'html' && hasTokens(token) ? paragraph(token.tokens) : [];
}

const COMMENT = /<!--(?<said>[\s\S]*?)-->/gu;
/** What Marp is told in a comment is not for the speaker. */
const SETTING =
  /^_?(?:class|theme|paginate|backgroundColor|backgroundImage|color|header|footer|size|style|marp|math|headingDivider)\s*:/u;
const notesIn = (tokens: readonly Token[]): string[] =>
  tokens.flatMap((token) =>
    token.type === 'html'
      ? [...token.raw.matchAll(COMMENT)]
          .map(({ groups }) => groups?.['said']?.trim() ?? '')
          .filter((said) => said !== '' && !SETTING.test(said))
      : notesIn(insideOf(token)),
  );

const isHeading = (token: Token, level: number): token is Tokens.Heading =>
  token.type === 'heading' && token.depth <= level;
function toldBy(tokens: readonly Token[]): Told | undefined {
  const at = tokens.findIndex((token) => isHeading(token, 2));
  const heading = tokens.find((token) => isHeading(token, 2));
  const rest = at === -1 ? tokens : tokens.toSpliced(at, 1);
  const parts: Part[][] = [[]];
  const titles: RichText[] = [];
  rest.forEach((token) => {
    if (isHeading(token, 3)) {
      titles.push(runsOf(token.tokens));
      parts.push([]);
      return;
    }
    const bold =
      token.type === 'heading' && hasTokens(token)
        ? runsOf(token.tokens, { bold: true })
        : undefined;
    const found = bold ? [textOf([{ runs: bold, look: { above: APART } }])] : partsOf(token);
    parts.push(found.reduce<Part[]>(withPart, parts.pop() ?? []));
  });
  const notes = notesIn(tokens).join('\n\n');
  const told: Told = {
    title: heading === undefined ? [] : runsOf(heading.tokens),
    level: heading?.depth,
    parts: parts[0] ?? [],
    columns: titles.map((title, i) => ({ title, parts: parts[i + 1] ?? [] })),
    notes: notes === '' ? undefined : notes,
  };
  const isEmpty = told.title.length === 0 && told.parts.length === 0 && told.columns.length === 0;
  return isEmpty ? undefined : told;
}

/** `name: value` at the head of the file, between two lines of `---`. */
const HEAD = /^\uFEFF?---\n(?<said>[\s\S]*?)\n---[^\S\n]*(?:\n|$)/u;
const settingsIn = (said: string): Map<string, string> =>
  new Map(
    said.split('\n').flatMap((line): [string, string][] => {
      const { name, value } = /^(?<name>\w+)\s*:\s*(?<value>.*?)\s*$/u.exec(line)?.groups ?? {};
      return name === undefined || value === undefined
        ? []
        : [[name, value.replaceAll(/^(?<sign>["'])(?<text>.*)\k<sign>$/gu, '$<text>')]];
    }),
  );

export function outlineOf(source: string): Outline {
  const text = source.replaceAll(/\r\n?/gu, '\n');
  const head = HEAD.exec(text);
  const tokens = lexer(head === null ? text : text.slice(head[0].length));
  const isCut = tokens.some(({ type }) => type === 'hr');
  const slides: Token[][] = [[]];
  tokens.forEach((token) => {
    const begins = isCut ? token.type === 'hr' : isHeading(token, 2);
    if (begins) slides.push([]);
    if (token.type !== 'hr') slides.at(-1)?.push(token);
  });
  return {
    settings: settingsIn(head?.groups?.['said'] ?? ''),
    slides: slides.flatMap((all) => toldBy(all) ?? []),
  };
}
