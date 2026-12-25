/** Puts other words in the place of those that the search has found. */
import { plain, type RichText } from '../model';
import { familyOf } from '../shapes/place';
import type { Editor } from './editor';
import { patched } from './edits';
import { folded, found, type Found } from './search';

type Span = { readonly from: number; readonly to: number };

/** Where the words stand in the text as it is written, one after the other. */
function spansOf(text: string, words: string): Span[] {
  const wanted = folded(words).trim();
  if (wanted === '') return [];
  let all = '';
  // Where each letter that is seen begins, by its place in the folded text: “㍿” becomes four, and many spaces one
  const begins = new Map<number, number>();
  // oxlint-disable-next-line no-restricted-syntax -- each sign has its place in the text that was folded so far
  for (const { segment, index } of new Intl.Segmenter().segment(text)) {
    const next = folded(segment);
    if (next === ' ' && all.endsWith(' ')) continue;
    begins.set(all.length, index);
    all += next;
  }
  begins.set(all.length, text.length);
  const spans: Span[] = [];
  // oxlint-disable-next-line no-restricted-syntax -- goes on from the end of each place that was found
  for (let at = all.indexOf(wanted); at !== -1;) {
    const [from, to] = [begins.get(at), begins.get(at + wanted.length)];
    const isWhole = from !== undefined && to !== undefined;
    if (isWhole) spans.push({ from, to });
    at = all.indexOf(wanted, at + (isWhole ? wanted.length : 1));
  }
  return spans;
}

/** The text with `by` for each of the words. It looks like the first letter that it takes the place of. */
export function replaced(text: RichText, words: string, by: string): RichText {
  const spans = spansOf(plain(text), words);
  if (spans.length === 0) return text;
  let start = 0;
  const runs = text.map((run) => {
    const [first, last] = [start, start + run.text.length];
    start = last;
    let out = '';
    let at = first;
    spans.forEach(({ from, to }) => {
      if (to <= first || from >= last) return;
      out += plain(text).slice(at, Math.max(at, from));
      if (from >= first) out += by;
      at = Math.min(last, to);
    });
    return { ...run, text: out + plain(text).slice(at, last) };
  });
  return runs.filter((run) => run.text !== '');
}

export function replaceCommands(editor: Editor) {
  /** Changes the texts of those, in one step. Says how many it did. */
  const replace = (all: readonly Found[], words: string, by: string): number => {
    if (editor.state().fixed) return 0;
    let count = 0;
    editor.editAll((diagram) => {
      const pages = diagram.pages.map((page) => {
        const ids = all.filter((one) => one.page === page.id).map(({ id }) => id);
        const { byId } = familyOf(page.things);
        const changed = ids.filter((id) => {
          const text = byId.get(id)?.text ?? [];
          return replaced(text, words, by) !== text;
        });
        count += changed.length;
        return patched(page, changed, (thing) => ({
          ...thing,
          text: replaced(thing.text, words, by),
        }));
      });
      return count === 0 ? diagram : { ...diagram, pages };
    });
    return count;
  };
  return {
    /** Puts other words into the text that was found there. */
    replaceIn: (one: Found, words: string, by: string): number => replace([one], words, by),
    /** The same in all texts of the drawing. */
    replaceAll: (words: string, by: string): number =>
      replace(found(editor.diagram(), words), words, by),
  };
}
