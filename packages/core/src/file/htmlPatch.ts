/**
 * Changes the words of a cell inside the HTML that it already has, so that all we do not know of stays: margins, the
 * room between lines, how a table is built. What comes out is read again, and only taken when it says the same.
 */
import { plain, type Kept, type RichText, type Run } from '../model';
import { alike, CELL_BREAK, RULE, sameLetters } from '../runs';
import { sizeIn, textIn } from './cellText';
import { ENTITIES } from './entities';
import { TOKEN } from './html';
import { inHtml, runHtml, writeHtml } from './htmlWrite';
import { lookup } from './names';
import { geometryOf } from './readCell';
import { parseStyle, patchStyle } from './style';
import { decoded } from './xml';

/** One letter, never half of one, and the piece of the text that says how it looks. */
type Letter = { readonly text: string; readonly run: Run };
const lettersOf = (text: RichText): Letter[] =>
  text.flatMap((run) => (run.text.match(/[\s\S]/gu) ?? []).map((one) => ({ text: one, run })));
const textOf = (letters: readonly Letter[]): string => letters.map(({ text }) => text).join('');
/** What HTML may drop or add by itself counts for nothing when places are looked up. A space that is kept may count. */
const COUNTED: readonly RegExp[] = [
  new RegExp(`[^ \\n\\r\\t${CELL_BREAK}${RULE}]`, 'u'),
  new RegExp(`[^\\s${RULE}]`, 'u'),
];

/** Where each letter that counts begins and ends in the HTML. */
const placesIn = (html: string, counted: RegExp): [number, number][] =>
  [...html.matchAll(TOKEN)].flatMap(({ index, groups = {} }) =>
    [...(groups['text'] ?? '').matchAll(/&(?:#x?[\da-f]+|[a-z]\w*);|[\s\S]/giu)].flatMap((one) => {
      const from = index + one.index;
      return (decoded(one[0], ENTITIES).match(/[\s\S]/gu) ?? [])
        .filter((letter) => counted.test(letter))
        .map((): [number, number] => [from, from + one[0].length]);
    }),
  );

/** How many letters two texts have in common from the start. */
function commonStart(a: readonly Letter[], b: readonly Letter[]): number {
  const at = a.findIndex(({ text, run }, i) => {
    const other = b[i];
    return other?.text !== text || !(other.run === run || alike(other.run, run));
  });
  return at === -1 ? a.length : at;
}

/** Letters as they look among those of `around`: only what is different there is said. */
function wordsIn(added: readonly Letter[], around: Run | undefined, before: string): string[] {
  const text = textOf(added);
  const [first] = added;
  if (first === undefined) return [''];
  const said = Object.fromEntries(
    Object.entries(first.run).filter(
      ([key, value]) =>
        around === undefined || !Object.entries(around).some(([k, v]) => k === key && v === value),
    ),
  );
  const isOne = added.every(({ run }) => run === first.run);
  return [inHtml(text, before), ...(isOne ? [runHtml({ ...said, text }, before)] : [])];
}

/** The HTML with other words in it, in each way that could be meant. */
function waysOf(html: string, old: readonly Letter[], now: readonly Letter[], counted: RegExp) {
  const isCounted = ({ text }: Letter): boolean => counted.test(text);
  const start = commonStart(old, now);
  const end = Math.min(
    commonStart(old.toReversed(), now.toReversed()),
    old.length - start,
    now.length - start,
  );
  const places = placesIn(html, counted);
  if (places.length !== old.filter(isCounted).length) return [];
  const before = old.slice(0, start);
  const first = before.filter(isCounted).length;
  const count = old.slice(start, old.length - end).filter(isCounted).length;
  const added = now.slice(start, now.length - end);
  const near = (old[start] ?? old[start - 1])?.run;
  const words = wordsIn(added, near, now[start - 1]?.text ?? '');
  const left = places[first - 1]?.[1] ?? 0;
  const right = places[first + count]?.[0] ?? html.length;
  const from = places[first]?.[0] ?? left;
  const to = places[first + count - 1]?.[1] ?? right;
  // Next to a letter, or between any two of the tags that stand there
  const gaps = [...html.slice(left, right).matchAll(TOKEN)].map(({ index }) => left + index);
  const room = textOf(before.slice(before.findLastIndex(isCounted) + 1));
  const tries: readonly (readonly [number, number, string])[] =
    count === 0
      ? [
          ...words.flatMap((one) => [left, right, ...gaps].map((at) => [at, at, one] as const)),
          [left, right, inHtml(room + textOf(added), '')],
        ]
      : words.flatMap((one) => [
          [from, to, one] as const,
          [left, to, one] as const,
          [from, right, one] as const,
          [left, right, one] as const,
        ]);
  return tries
    .filter(([a, b]) => !html.slice(a, b).includes('<'))
    .map(([a, b, more]) => html.slice(0, a) + more + html.slice(b));
}

/** The HTML with the words of `text` in place of those of `before`, or nothing if that cannot be said by them alone. */
function patchHtml(
  html: string,
  [before, text]: readonly [RichText, RichText],
  read: (html: string) => RichText,
): string | undefined {
  const [old, now] = [lettersOf(before), lettersOf(text)];
  const meant = spacesIn(text);
  return COUNTED.flatMap((counted) => waysOf(html, old, now, counted)).find((one) =>
    sameLetters(spacesIn(read(one)), meant),
  );
}

/** A space that HTML would drop is written as one that it keeps. */
const spaced = (run: Run): Run => ({ ...run, text: run.text.replaceAll('\u{A0}', ' ') });
const spacesIn = (text: RichText): RichText => text.map((run) => spaced(run));

/** What a cell says for a text that was changed, and the style that this asks for. */
export function textAsKept(
  { cell, around }: Kept,
  style: string,
  [before, text]: readonly [RichText, RichText],
): { readonly style: string; readonly value: string } {
  const find = parseStyle(style);
  // A plain cell shows its text as it is written: one with parts of several looks has to become HTML
  if (find.get('html') !== '1')
    return text.every((run) => Object.keys(run).length === 1)
      ? { style, value: plain(text) }
      : { style: patchStyle(style, { html: '1' }), value: writeHtml(text) };
  const html = (around === undefined ? cell.attrs['value'] : around.attrs['label']) ?? '';
  const value = patchHtml(
    html,
    [before, text],
    (one) => textIn(one, lookup(find), sizeIn(geometryOf(cell))).text,
  );
  return { style, value: value ?? writeHtml(text) };
}
