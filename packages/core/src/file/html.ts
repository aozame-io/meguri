/**
 * The text of a cell, which a `.drawio` file keeps as a piece of HTML. Only what a text can look like is read out of
 * it: bold, italic, colors, sizes, line breaks, rules. Nothing of the HTML itself gets to the page, so a file from anybody is
 * safe to open.
 */
import { tidy } from '../canvas/marks';
import { plain, TEXT_LOOK, type RichText, type Run } from '../model';
import { joined, RULE, ruleLines, sliced, spliced, type Letters } from '../runs';
import { colorOf } from './color';
import { ENTITIES } from './entities';
import { decoded } from './xml';

/** `count` is how many points a list has so far, or cells a row. */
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
/** Before the points of a list in a list. */
const GAP = '\u{2003}';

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
  if (BLOCKS.has(tag)) style.align = tag === 'center' ? tag : sideOf(align);
  if (tag === 'sub' || tag === 'sup') style.level = tag;
  if (tag === 'mark') style.back = '#ffff00';
  if (tag === 'font') {
    style.family = familyIn(attrOf(attrs, 'face'));
    const [color, size] = [attrOf(attrs, 'color'), Number(attrOf(attrs, 'size'))];
    if (color !== undefined) style.color = colorOf(color);
    if (size >= 1 && size <= 7) style.size = FONT_SIZES[size - 1];
  }
  for (const part of (attrOf(attrs, 'style') ?? '').split(';')) {
    const at = part.indexOf(':');
    const [name, value] = [part.slice(0, at).trim().toLowerCase(), part.slice(at + 1).trim()];
    if (at === -1 || value === '') continue;
    if (name === 'text-align' && BLOCKS.has(tag)) style.align = sideOf(value) ?? style.align;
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
  }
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
  const write = (text: string): void => {
    if (isOwed) runs.push({ text: '\n' });
    isOwed = false;
    runs.push(open.reduce<Run>((run, { style }) => Object.assign(run, said(style)), { text }));
  };
  const sizeNow = (): number =>
    open.findLast(({ style }) => style.size !== undefined)?.style.size ?? size;
  /** What stands before a point of a list. */
  const point = (): string => {
    const lists = open.filter((one) => one.tag === 'ol' || one.tag === 'ul');
    const last = lists.at(-1);
    if (last !== undefined) last.count += 1;
    return `${GAP.repeat(Math.max(0, lists.length - 1))}${last?.tag === 'ol' ? `${String(last.count)}.` : '•'} `;
  };
  const block = (): void => {
    if (!isLineEmpty) isOwed = true;
    isLineEmpty = true;
  };
  for (const { groups = {} } of html.matchAll(TOKEN)) {
    const tag = groups['tag']?.toLowerCase();
    if (silent !== undefined) {
      if (tag === silent && groups['close'] === '/') silent = undefined;
      continue;
    }
    if (tag === undefined) {
      // White space in HTML is one space, and none at the start of a line
      const words = decoded((groups['text'] ?? '').replaceAll(/[ \t\r\n]+/gu, ' '), ENTITIES);
      const text = isLineEmpty ? words.replace(/^ +/u, '') : words;
      // Nor is there any between the cells of a table
      if (text === '' || (text === ' ' && open.at(-1)?.tag === 'tr')) continue;
      write(text);
      isLineEmpty = false;
    } else if (groups['close'] === '/') {
      const at = open.findLastIndex((one) => one.tag === tag);
      if (at !== -1) open.splice(at);
      if (BLOCKS.has(tag)) block();
      if (tag === 'td' || tag === 'th') {
        // What is a block of its own in a cell ends no line of the text
        isOwed = false;
        isLineEmpty = false;
      }
    } else if (tag === 'br') {
      write('\n');
      isLineEmpty = true;
    } else if (SILENT.has(tag)) silent = tag;
    else {
      if (BLOCKS.has(tag)) block();
      if (tag === 'hr') {
        write(RULE);
        isLineEmpty = false;
        block();
      }
      const row =
        tag === 'td' || tag === 'th' ? open.findLast((one) => one.tag === 'tr') : undefined;
      if (row !== undefined) {
        // The break after the row before is written even when this cell is empty
        write(row.count > 0 ? '\t' : '');
        isLineEmpty = true;
        row.count += 1;
      }
      if (tag === 'hr' || /\/\s*$/u.test(groups['attrs'] ?? '')) continue;
      open.push({ tag, style: styleOf(tag, groups['attrs'] ?? '', sizeNow()), count: 0 });
      if (tag === 'li') {
        write(point());
        isLineEmpty = false;
      }
    }
  }
  const text = joined(runs);
  // A `<br>` at the very end is how an editor holds an empty line open, and is not seen
  const last = text.at(-1);
  return last?.text.endsWith('\n') === true
    ? joined([...text.slice(0, -1), { ...last, text: last.text.slice(0, -1) }])
    : text;
}

/** Only what is said: a color that nobody can read says nothing, and must not take the one around it away. */
const said = (style: Letters): Letters =>
  Object.fromEntries(Object.entries(style).filter(([, value]) => value !== undefined));

/** Stands for a rule while a text becomes HTML, where no other character can be mistaken for it. */
const MARK = '\u{FFFF}';
/** The rules marked, without the line breaks after them: a rule ends its line by itself. */
const marked = (text: RichText): RichText =>
  ruleLines(plain(text)).reduceRight<RichText>((now, at) => {
    const isLast = plain(now).charAt(at + RULE.length) !== '\n';
    return spliced(now, [at, at + RULE.length + (isLast ? 0 : 1)], MARK);
  }, text);

/** `before` is what stands before the text: a space there, or nothing at the start, says how its own is kept. */
const inHtml = (text: string, before: string): string =>
  text
    // Several spaces, or one where a line begins, would be lost
    .replaceAll(' ', (space, at: number) =>
      /^$|[\n\u{FFFF} ]/u.test(at === 0 ? before : text.charAt(at - 1)) ? '\u{A0}' : space,
    )
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('\u{A0}', '&nbsp;')
    .replaceAll('\n', '<br>')
    .replaceAll(MARK, '<hr>');

const css = (run: Run): string =>
  [
    run.bold === false ? 'font-weight: normal;' : '',
    run.italic === false ? 'font-style: normal;' : '',
    run.color === undefined ? '' : `color: ${run.color};`,
    run.size === undefined ? '' : `font-size: ${String(run.size)}px;`,
    run.family === undefined ? '' : `font-family: ${run.family.replaceAll(/["&;<>]/gu, '')};`,
    run.back === undefined ? '' : `background-color: ${run.back};`,
  ]
    .filter((part) => part !== '')
    .join(' ');

const runHtml = (run: Run, before: string): string => {
  let inside = inHtml(run.text, before);
  if (run.level !== undefined) inside = `<${run.level}>${inside}</${run.level}>`;
  if (run.strike === true) inside = `<s>${inside}</s>`;
  if (run.underline === true) inside = `<u>${inside}</u>`;
  if (run.italic === true) inside = `<i>${inside}</i>`;
  if (run.bold === true) inside = `<b>${inside}</b>`;
  const style = css(run);
  return style === '' ? inside : `<span style="${style}">${inside}</span>`;
};
const runsHtml = (text: RichText): string =>
  text.map((run, i) => runHtml(run, text[i - 1]?.text.slice(-1) ?? '')).join('');

/** Each line in a block of its own, which is what can say where it stands, and those with tabs as rows of a table. */
function linesHtml(text: RichText): string {
  let at = 0;
  const lines = plain(text)
    .split('\n')
    .map((line) => {
      const inside = sliced(text, at, at + line.length);
      at += line.length + 1;
      const align = inside[0]?.align;
      const style = align === undefined ? '' : ` style="text-align: ${align};"`;
      if (line.includes('\t')) return `<tr>${cellsHtml(inside, style)}</tr>`;
      return `<div${style}>${line === '' ? '<br>' : runsHtml(marked(inside))}</div>`;
    });
  return lines.join('').replaceAll(/(?:<tr>.*?<\/tr>)+/gsu, '<table>$&</table>');
}
function cellsHtml(line: RichText, style: string): string {
  let at = 0;
  return plain(line)
    .split('\t')
    .map((cell) => {
      const inside = sliced(line, at, at + cell.length);
      at += cell.length + 1;
      return `<td${style}>${runsHtml(inside)}</td>`;
    })
    .join('');
}
export const writeHtml = (text: RichText): string =>
  text.some((run) => run.align !== undefined || run.text.includes('\t'))
    ? linesHtml(text)
    : runsHtml(marked(text)) + (plainEnd(text) ? '<br>' : '');
/** Whether the text ends with a line break, which HTML would not show without another one. */
const plainEnd = (text: RichText): boolean => text.at(-1)?.text.endsWith('\n') === true;
