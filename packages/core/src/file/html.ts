/**
 * The text of a cell, which a `.drawio` file keeps as a piece of HTML. Only what a text can look like is read out of
 * it: bold, italic, colors, sizes, line breaks, rules. Nothing of the HTML itself gets to the page, so a file from anybody is
 * safe to open.
 */
import { tidy } from '../canvas/marks';
import { isInList, withLineLooks, type LineLook } from '../lists';
import { TEXT_LOOK, type RichText, type Run } from '../model';
import { CELL_BREAK, joined, RULE, type Letters } from '../runs';
import { colorOf } from './color';
import { ENTITIES } from './entities';
import { asRows, cellLineOf, CELLS } from './htmlTables';
import { decoded } from './xml';

/** `count` is how many cells a row has so far. */
type Open = { tag: string; style: Letters; count: number };

const TOKEN =
  /<!--[\s\S]*?-->|<(?<close>\/?)(?<tag>[a-zA-Z][\w:-]*)(?<attrs>(?:"[^"]*"|'[^']*'|[^>"'])*)>|(?<text>[^<]+|<)/gu;
const BLOCKS = new Set(
  'address article blockquote center dd div dl dt figure footer h1 h2 h3 h4 h5 h6 header hr li ol p pre section table tr ul'.split(
    ' ',
  ),
);
/** What is inside these is no text for people. */
const SILENT = new Set(['script', 'style', 'title', 'template', 'noscript']);
/** `<font size="4">` in pixels. */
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
  if (tag === 'table' || CELLS.has(tag)) style.cell = cellLineOf(attrOf(attrs, 'border'), css);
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
    if (name === 'background' || name === 'background-color') style.back = colorOf(value);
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
  const depthNow = (): number => open.filter(({ tag }) => tag === 'ol' || tag === 'ul').length;
  /** What a line that begins here is: in a point of a list, it goes on below that. */
  const lineLook = (): LineLook =>
    open.some(({ tag }) => tag === 'li') ? { depth: depthNow() } : {};
  /** One in a cell ends no row. */
  const lineBreak = (): string => {
    const inner = open.findLast(({ tag }) => tag === 'tr' || CELLS.has(tag));
    return inner === undefined || inner.tag === 'tr' ? '\n' : CELL_BREAK;
  };
  const write = (text: string): void => {
    if (isOwed) {
      runs.push({ text: lineBreak() });
      looks.push(lineLook());
    }
    isOwed = false;
    runs.push(open.reduce<Run>((run, { style }) => Object.assign(run, said(style)), { text }));
  };
  const sizeNow = (): number =>
    open.findLast(({ style }) => style.size !== undefined)?.style.size ?? size;
  const beginPoint = (): void => {
    write('');
    const last = open.findLast(({ tag }) => tag === 'ol' || tag === 'ul');
    const depth = depthNow() - 1;
    looks[looks.length - 1] = {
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
      if (at !== -1) open.splice(at);
      if (BLOCKS.has(tag)) block();
      if (CELLS.has(tag)) {
        // What is a block of its own in a cell ends no line of the text
        isOwed = false;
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
      if (row !== undefined) {
        // The break after the row before is written even when this cell is empty
        write(row.count > 0 ? '\t' : '');
        isLineEmpty = true;
        row.count += 1;
      }
      if (tag === 'hr' || /\/\s*$/u.test(groups['attrs'] ?? '')) return;
      open.push({ tag, style: styleOf(tag, groups['attrs'] ?? '', sizeNow()), count: 0 });
      if (tag === 'li') beginPoint();
    }
  });
  const rows = asRows(joined(runs), looks);
  const text = withoutLastBreak(rows.text, rows.looks.at(-1)?.list !== undefined);
  return rows.looks.some(isInList) ? withLineLooks(text, rows.looks) : text;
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
