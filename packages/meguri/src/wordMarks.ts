/** Marks the words that are not the same in two blocks, without a change to what is on the page. */
import { changedWords, type Word } from './textChanges';

const GONE = 'meguri-gone';
const COME = 'meguri-come';
/** The parts of the page with these letters of the block. */
function rangesOf(block: Element, words: readonly Word[]): Range[] {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const found: Range[] = [];
  let at = 0;
  // oxlint-disable-next-line no-restricted-syntax -- a walker is only gone through step by step
  while (walker.nextNode()) {
    const { currentNode: node } = walker;
    const [start, size] = [at, node.textContent?.length ?? 0];
    at += size;
    words
      .filter(({ from, to }) => to > start && from < start + size)
      .forEach(({ from, to }) => {
        const range = document.createRange();
        range.setStart(node, Math.max(0, from - start));
        range.setEnd(node, Math.min(size, to - start));
        found.push(range);
      });
  }
  return found;
}
/** Marks them in each pair of blocks, until it is told to stop. An old browser shows both without marks. */
export function markWords(pairs: readonly (readonly [Element, Element])[]): () => void {
  if (typeof Highlight === 'undefined' || !('highlights' in CSS)) return () => undefined;
  const all = pairs.map(([was, now]) => {
    const [gone, come] = changedWords(was.textContent, now.textContent);
    return [rangesOf(was, gone), rangesOf(now, come)] as const;
  });
  CSS.highlights.set(GONE, new Highlight(...all.flatMap(([gone]) => gone)));
  CSS.highlights.set(COME, new Highlight(...all.flatMap(([, come]) => come)));
  return () => {
    CSS.highlights.delete(GONE);
    CSS.highlights.delete(COME);
  };
}
