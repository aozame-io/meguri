/** Writes the text of a cell as the piece of HTML that a `.drawio` file keeps. */
import { hasLineLooks, isInList, lineLooks, type LineLook } from '../lists';
import { plain, type RichText, type Run } from '../model';
import { CELL_BREAK, cellsBegun, coveredIn, RULE, ruleLines, sliced, spliced } from '../runs';

/** Stands for a rule while a text becomes HTML, where no other character can be mistaken for it. */
const MARK = '\u{FFFF}';
/** The rules marked, without the line breaks after them: a rule ends its line by itself. */
const marked = (text: RichText): RichText =>
  ruleLines(plain(text)).reduceRight<RichText>((now, at) => {
    const isLast = plain(now).charAt(at + RULE.length) !== '\n';
    return spliced(now, [at, at + RULE.length + (isLast ? 0 : 1)], MARK);
  }, text);

/** `before` is what stands before the text: a space there, or nothing at the start, says how its own is kept. */
export const inHtml = (text: string, before: string): string =>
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
    .replaceAll(CELL_BREAK, '<br>')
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

export const runHtml = (run: Run, before: string): string => {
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

type Written = { readonly look: LineLook; readonly html: string; readonly style?: string };
/** The lines of a list say themselves how much room is around them. */
const FLUSH = ' style="margin-top: 0px; margin-bottom: 0px;"';
const TAGS = { dot: 'ul', number: 'ol' } as const;
/** Lines with those that are points put into lists, and what goes on below a point into that. */
function listsHtml(lines: readonly Written[], around = 0): string {
  const [first, ...rest] = lines;
  if (first === undefined) return '';
  const { list, depth = 0 } = first.look;
  if (list === undefined) return first.html + listsHtml(rest, around);
  const end = rest.findIndex(({ look }) => !isInList(look) || (look.depth ?? 0) < depth);
  const [inside, after] = end === -1 ? [rest, []] : [rest.slice(0, end), rest.slice(end)];
  // Another kind at the same depth is another list, and so is what goes on below nothing
  const other = inside.findIndex(({ look }) => (look.depth ?? 0) === depth && look.list !== list);
  const own = [first, ...(other === -1 ? inside : inside.slice(0, other))];
  const left = other === -1 ? after : [...inside.slice(other), ...after];
  const isPoint = ({ look }: Written): boolean => (look.depth ?? 0) === depth;
  const points = own.flatMap((line, i) => {
    if (!isPoint(line)) return [];
    const next = own.findIndex((one, k) => k > i && isPoint(one));
    const below = own.slice(i + 1, next === -1 ? undefined : next);
    return [`<li${line.style ?? ''}>${line.html}${listsHtml(below, depth + 1)}</li>`];
  });
  const inner = `<${TAGS[list]}${FLUSH}>${points.join('')}</${TAGS[list]}>`;
  // One that begins further in is put into lists that have no point
  const [before, behind] = [`<ul${FLUSH}>`, '</ul>'].map((tag) =>
    tag.repeat(Math.max(0, depth - around)),
  );
  return `${before ?? ''}${inner}${behind ?? ''}${listsHtml(left, around)}`;
}

/** Each line in a block of its own, which is what can say where it stands, and those with tabs as rows of a table. */
function linesHtml(text: RichText): string {
  let at = 0;
  const looks = lineLooks(text);
  const written = plain(text).split('\n');
  let next = 0;
  const covered = written.map((line) => {
    const from = next;
    next += line.length + 1;
    return line.includes('\t') ? coveredIn(sliced(text, from, from + line.length)) : [];
  });
  const below = (i: number) => covered.slice(i + 1);
  const lines = written.map((line, i): Written => {
    const look = looks[i] ?? {};
    const inside = sliced(text, at, at + line.length);
    at += line.length + 1;
    const align = inside[0]?.align;
    const says = [
      align === undefined ? '' : `text-align: ${align};`,
      look.above === undefined && look.below === undefined
        ? ''
        : `margin: ${String(look.above ?? 0)}px 0px ${String(look.below ?? 0)}px;`,
    ].filter((part) => part !== '');
    const style = says.length === 0 ? '' : ` style="${says.join(' ')}"`;
    if (line.includes('\t')) return { look, html: `<tr>${cellsHtml(inside, below(i))}</tr>` };
    const html = runsHtml(marked(inside));
    if (look.list !== undefined) return { look, html, style };
    return { look, html: `<div${style}>${line === '' ? '<br>' : html}</div>` };
  });
  return listsHtml(lines).replaceAll(/(?:<tr>.*?<\/tr>)+/gsu, (rows) =>
    rows.includes(LINED)
      ? `<table style="border-collapse: collapse;">${rows}</table>`
      : `<table>${rows}</table>`,
  );
}
const LINED = 'border: 1px solid ';
/** `below` is which cells of the rows after it belong to one above. */
function cellsHtml(line: RichText, below: readonly (readonly boolean[])[]): string {
  let at = 0;
  const begun = cellsBegun(line);
  const covered = coveredIn(line);
  const { cell: color } = line.find(({ cell }) => cell !== undefined) ?? {};
  return plain(line)
    .split('\t')
    .map((cell, i) => {
      const inside = sliced(line, at, at + cell.length);
      const { cellBack: back, merged } = begun[i] ?? {};
      at += cell.length + 1;
      if (merged === true || covered[i] === true) return '';
      const next = begun.findIndex((one, k) => k > i && one.merged !== true);
      const span = (next === -1 ? begun.length : next) - i;
      const align = inside[0]?.align;
      const says = [
        ...(color === undefined ? [] : [`${LINED}${color};`]),
        ...(align === undefined ? [] : [`text-align: ${align};`]),
        ...(back === undefined ? [] : [`background-color: ${back};`]),
      ];
      const style = says.length === 0 ? '' : ` style="${says.join(' ')}"`;
      const wide = span === 1 ? '' : ` colspan="${String(span)}"`;
      const end = below.findIndex((row) => row[i] !== true);
      const down = (end === -1 ? below.length : end) + 1;
      const high = down === 1 ? '' : ` rowspan="${String(down)}"`;
      return `<td${wide}${high}${style}>${runsHtml(inside)}</td>`;
    })
    .join('');
}
export const writeHtml = (text: RichText): string =>
  hasLineLooks(text) || text.some((run) => run.align !== undefined || run.text.includes('\t'))
    ? linesHtml(text)
    : runsHtml(marked(text)) + (plainEnd(text) ? '<br>' : '');
/** Whether the text ends with a line break, which HTML would not show without another one. */
const plainEnd = (text: RichText): boolean => text.at(-1)?.text.endsWith('\n') === true;
