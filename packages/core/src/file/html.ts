/**
 * The text of a cell, which a `.drawio` file keeps as a piece of HTML. Only what a text can look like is read out of
 * it: bold, italic, colors, sizes, line breaks, rules. Nothing of the HTML itself gets to the page, so a file from anybody is
 * safe to open.
 */
import { tidy } from '../canvas/marks';
import { saysLine, withLineLooks, type LineLook } from '../lists';
import { TEXT_LOOK, type RichText, type Run } from '../model';
import { CELL_BREAK, joined, RULE, type Letters } from '../runs';
import { colorOf as colorIn } from './color';
import { ENTITIES } from './entities';
import { roomAround } from './htmlRoom';
import { asRows, cellLineOf, CELLS, spanOf, type Held } from './htmlTables';
import { decoded } from './xml';

/** `count` is how many cells a row has so far, and `held` for how many more rows cells reach down into each column. */
type Open = {
  tag: string;
  style: Letters;
  below: number;
  count: number;
  span: number;
  held: Map<number, Held>;
};

export const TOKEN =
  /<!--[\s\S]*?-->|<(?<close>\/?)(?<tag>[a-zA-Z][\w:-]*)(?<attrs>(?:"[^"]*"|'[^']*'|[^>"'])*)>|(?<text>[^<]+|<)/gu;
const BLOCKS = new Set(
  'address article blockquote center dd div dl dt figure footer h1 h2 h3 h4 h5 h6 header hr li ol p pre section table tr ul'.split(
    ' ',
  ),
);
/** What is inside these is no text for people. */
const SILENT = new Set(['script', 'style', 'title', 'template', 'noscript']);
/** Among letters, `inherit` only says what is so anyway. */
const colorOf = (value: string | undefined) => (value === 'inherit' ? undefined : colorIn(value));

/** `<font size="4">`. */
const FONT_SIZES = [10, 13, 16, 18, 24, 32, 48];
/** From `h1` on, by how much their letters are larger than those around them. */
const HEADINGS = [2, 1.5, 1.17, 1, 0.83, 0.67];
/** A size of CSS in pixels, for letters among others that are `around` pixels large. */
function sizeOf(value: string, around: number): number | undefined {
  const { size, unit = '' } =
    /^(?<size>[\d.]+)(?<unit>px|pt|em|%)/u.exec(value.toLowerCase())?.groups ?? {};
  const by = { px: 1, pt: 4 / 3, em: around, '%': around / 100 }[unit];
  return size === undefined || by === undefined ? undefined : tidy(Number(size) * by) || undefined;
}

const attrOf = (attrs: string, name: string): string | undefined => {
  const found = new RegExp(
    `(?:^|\\s)${name}\\s*=\\s*(?:"(?<double>[^"]*)"|'(?<single>[^']*)'|(?<bare>[^\\s"'>]+))`,
    'iu',
  ).exec(attrs)?.groups;
  const value = found?.['double'] ?? found?.['single'] ?? found?.['bare'];
  return value === undefined ? undefined : decoded(value, ENTITIES);
};

const sideOf = (value: string | undefined): Letters['align'] =>
  (['left', 'center', 'right'] as const).find((side) => side === value);
/** The first of the fonts asked for, unless it is only what the letters have around them. */
function familyIn(value: string | undefined): string | undefined {
  const name = value?.split(',')[0]?.replaceAll(/["']/gu, '').trim();
  return name === '' || name === 'inherit' || name === 'initial' ? undefined : name;
}

function styleOf(tag: string, attrs: string, around: number): Letters {
  const style: { -readonly [K in keyof Letters]: Letters[K] } = {};
  const heading = HEADINGS[Number(/^h(?<level>[1-6])$/u.exec(tag)?.groups?.['level']) - 1];
  if (heading !== undefined && heading !== 1) style.size = tidy(around * heading);
  if (/^(?:b|strong|th|h[1-6])$/u.test(tag)) style.bold = true;
  if (tag === 'i' || tag === 'em') style.italic = true;
  if (tag === 'u') style.underline = true;
  if (tag === 's' || tag === 'strike' || tag === 'del') style.strike = true;
  const align = attrOf(attrs, 'align');
  const isBox = BLOCKS.has(tag) || CELLS.has(tag);
  if (isBox) style.align = tag === 'center' ? tag : sideOf(align);
  const css = attrOf(attrs, 'style') ?? '';
  const isInTable = tag === 'table' || tag === 'tr' || CELLS.has(tag);
  if (tag !== 'tr' && isInTable) {
    const lines = { border: attrOf(attrs, 'border'), color: attrOf(attrs, 'bordercolor') };
    style.cell = cellLineOf(lines, css);
  }
  if (isInTable) style.cellBack = colorOf(attrOf(attrs, 'bgcolor'));
  if (tag === 'sub' || tag === 'sup') style.level = tag;
  if (tag === 'mark') style.back = '#ffff00';
  if (tag === 'font') {
    style.family = familyIn(attrOf(attrs, 'face'));
    const [color, size] = [attrOf(attrs, 'color'), Number(attrOf(attrs, 'size'))];
    if (color !== undefined) style.color = colorOf(color);
    if (size >= 1 && size <= 7) style.size = FONT_SIZES[size - 1];
  }
  css.split(';').forEach((part) => {
    const at = part.indexOf(':');
    const [name, value] = [part.slice(0, at).trim().toLowerCase(), part.slice(at + 1).trim()];
    if (at === -1 || value === '') return;
    if (name === 'text-align' && isBox) style.align = sideOf(value) ?? style.align;
    if (name === 'color') style.color = colorOf(value) ?? style.color;
    if (name === 'background' || name === 'background-color')
      style[isInTable ? 'cellBack' : 'back'] = colorOf(value);
    if (name === 'font-family') style.family = familyIn(value);
    if (name === 'vertical-align' && (value === 'sub' || value === 'super'))
      style.level = value === 'sub' ? 'sub' : 'sup';
    if (name === 'font-weight') style.bold = /^(?:bold|[6-9]00)/u.test(value);
    if (name === 'font-style') style.italic = value.startsWith('italic');
    if (name.startsWith('text-decoration')) {
      if (value.includes('underline')) style.underline = true;
      if (value.includes('line-through')) style.strike = true;
    }
    if (name === 'font-size') {
      const size = sizeOf(value, around);
      if (size !== undefined) style.size = size;
    }
  });
  return style;
}

/** `size` is that of the letters which say nothing of theirs. */
export function readHtml(html: string, size = TEXT_LOOK.size): RichText {
  const runs: Run[] = [];
  const open: Open[] = [];
  let silent: string | undefined;
  /** A line break that is owed: written when more text comes, so that a last `</div>` adds no line. */
  let isOwed = false;
  let isLineEmpty = true;
  /** A point of a list has begun, and nothing stands in it so far. */
  let isBare = false;
  const looks: LineLook[] = [{}];
  /** Between two blocks is the larger one of the room below the first and above the second. */
  let room = 0;
  const keepOff = (by: number): void => {
    if (!open.some(({ tag }) => CELLS.has(tag))) room = Math.max(room, by);
  };
  const depthNow = (): number => open.filter(({ tag }) => tag === 'ol' || tag === 'ul').length;
  /** What a line that begins here is: in a point of a list, it goes on below that. */
  const lineLook = (): LineLook =>
    open.some(({ tag }) => tag === 'li') ? { depth: depthNow() } : {};
  /** One in a cell ends no row. */
  const lineBreak = (): string => {
    const inner = open.findLast(({ tag }) => tag === 'tr' || CELLS.has(tag));
    return inner === undefined || inner.tag === 'tr' ? '\n' : CELL_BREAK;
  };
  const write = (text: string, more: Letters = {}): void => {
    if (isOwed) {
      runs.push({ text: lineBreak() });
      looks.push(lineLook());
    }
    if (room > 0 && (isOwed || isLineEmpty))
      looks[looks.length - 1] = { ...looks.at(-1), above: room };
    if (text !== '') room = 0;
    isOwed = false;
    runs.push(open.reduce<Run>((run, { style }) => Object.assign(run, said(style)), { text }));
    const last = runs.at(-1);
    if (last !== undefined) runs[runs.length - 1] = { ...last, ...said(more) };
  };
  const sizeNow = (): number =>
    open.findLast(({ style }) => style.size !== undefined)?.style.size ?? size;
  const beginPoint = (): void => {
    write('');
    const last = open.findLast(({ tag }) => tag === 'ol' || tag === 'ul');
    const depth = depthNow() - 1;
    const above = looks.at(-1)?.above;
    looks[looks.length - 1] = {
      ...(above === undefined ? {} : { above }),
      list: last?.tag === 'ol' ? 'number' : 'dot',
      ...(depth > 0 ? { depth } : {}),
    };
    isBare = true;
  };
  const endPoint = (): void => {
    if (isBare) isOwed = true;
    isBare = false;
  };
  const block = (): void => {
    if (!isLineEmpty) isOwed = true;
    isLineEmpty = true;
  };
  const backIn = ({ cellBack }: Letters): Letters['cellBack'] =>
    cellBack ?? open.findLast(({ style }) => style.cellBack !== undefined)?.style.cellBack;
  /** Empty cells where one from a row above reaches down, so that the others stay in their columns. */
  const passHeld = (row: Open): void => {
    const held = open.findLast(({ tag }) => tag === 'table')?.held;
    const from = held?.get(row.count);
    if (held === undefined || from === undefined || from.left === 0) return;
    const { left, cellBack, merged } = from;
    held.set(row.count, { ...from, left: left - 1 });
    // No tab begins the first one, so it needs a letter
    write(row.count > 0 ? '\t' : '\u{A0}', {
      cellBack,
      upward: true,
      ...(merged ? { merged } : {}),
    });
    isLineEmpty = false;
    row.count += 1;
    passHeld(row);
  };
  /** One that is as wide as several takes their tabs, too. */
  const endCell = ({ style, span }: Open, isEmpty: boolean): void => {
    const row = open.at(-1);
    if (row?.tag !== 'tr') return;
    const cellBack = backIn(style);
    // No tab begins the first one, so its color needs a letter
    if (isEmpty && row.count === 1 && cellBack !== undefined) write('\u{A0}', { cellBack });
    Array.from({ length: span - 1 }).forEach(() => {
      write('\t', { cellBack, merged: true });
    });
    row.count += span - 1;
  };
  html.matchAll(TOKEN).forEach(({ groups = {} }) => {
    const tag = groups['tag']?.toLowerCase();
    if (silent !== undefined) {
      if (tag === silent && groups['close'] === '/') silent = undefined;
      return;
    }
    if (tag === undefined) {
      // White space in HTML is one space, and none at the start of a line
      const words = decoded((groups['text'] ?? '').replaceAll(/[ \t\r\n]+/gu, ' '), ENTITIES);
      const text = isLineEmpty ? words.replace(/^ +/u, '') : words;
      // Nor is there any between the cells of a table
      if (text === '' || (text === ' ' && open.at(-1)?.tag === 'tr')) return;
      write(text);
      isLineEmpty = false;
      isBare = false;
    } else if (groups['close'] === '/') {
      const at = open.findLastIndex((one) => one.tag === tag);
      if (tag === 'li') endPoint();
      const ended = open[at];
      if (tag === 'tr' && ended !== undefined && ended.count > 0) passHeld(ended);
      const [closed] = at === -1 ? [] : open.splice(at);
      if (BLOCKS.has(tag)) block();
      if (closed !== undefined) keepOff(closed.below);
      if (CELLS.has(tag)) {
        // What is a block of its own in a cell ends no line of the text
        const isEmpty = isLineEmpty && !isOwed;
        isOwed = false;
        if (closed !== undefined) endCell(closed, isEmpty);
        isLineEmpty = false;
      }
    } else if (tag === 'br') {
      write(lineBreak());
      looks.push(lineLook());
      isLineEmpty = true;
      isBare = false;
    } else if (SILENT.has(tag)) silent = tag;
    else {
      if (BLOCKS.has(tag)) block();
      if (tag === 'hr') {
        write(RULE);
        isLineEmpty = false;
        block();
      }
      const row = CELLS.has(tag) ? open.findLast((one) => one.tag === 'tr') : undefined;
      const attrs = groups['attrs'] ?? '';
      const style = styleOf(tag, attrs, sizeNow());
      const { above, below } = roomAround(tag, attrs, style.size ?? sizeNow(), depthNow());
      keepOff(above);
      if (row !== undefined) {
        passHeld(row);
        // The break after the row before is written even when this cell is empty
        write(row.count > 0 ? '\t' : '', { cellBack: style.cellBack });
        isLineEmpty = true;
        row.count += 1;
      }
      if (tag === 'hr' || /\/\s*$/u.test(attrs)) return;
      const span = spanOf(attrOf(attrs, 'colspan'));
      const down = spanOf(attrOf(attrs, 'rowspan')) - 1;
      const held = open.findLast((one) => one.tag === 'table')?.held;
      if (row !== undefined && down > 0)
        Array.from({ length: span }).forEach((_, i) => {
          held?.set(row.count - 1 + i, {
            left: down,
            merged: i > 0,
            cellBack: backIn(style),
          });
        });
      open.push({ tag, style, below, count: 0, span, held: new Map() });
      if (tag === 'li') beginPoint();
    }
  });
  const rows = asRows(joined(runs), looks);
  const text = withoutLastBreak(rows.text, rows.looks.at(-1)?.list !== undefined);
  const last = rows.looks.at(-1);
  const all =
    room === 0 || last === undefined
      ? rows.looks
      : [...rows.looks.slice(0, -1), { ...last, below: room }];
  return all.some(saysLine) ? withLineLooks(text, all) : text;
}

/** A `<br>` at the very end is how an editor holds an empty line open, and is not seen. An empty point of a list is. */
function withoutLastBreak(text: RichText, isPoint: boolean): RichText {
  const last = text.at(-1);
  return !isPoint && last?.text.endsWith('\n') === true
    ? joined([...text.slice(0, -1), { ...last, text: last.text.slice(0, -1) }])
    : text;
}

/** Only what is said: a color that nobody can read says nothing, and must not take the one around it away. */
const said = (style: Letters): Letters =>
  Object.fromEntries(Object.entries(style).filter(([, value]) => value !== undefined));
