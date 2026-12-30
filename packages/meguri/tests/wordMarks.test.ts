/** The marks on the words that are different in two blocks. */
import { expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { markWords } from '../src/wordMarks';

setupDom();

test('words that are different are marked, also over several parts of the block', () => {
  class Marks extends Set<Range> {
    constructor(...ranges: Range[]) {
      super(ranges);
    }
  }
  const highlights = new Map<string, Marks>();
  const before = Object.getOwnPropertyDescriptor(globalThis, 'CSS');
  const block = (html: string): Element => {
    const made = document.createElement('p');
    made.innerHTML = html;
    return made;
  };
  const pairs = [
    [block('The big <b>red</b> house stands here'), block('The big blue house stands he<i>re</i>')],
    [block('one two three four'), block('one two three fo<b>ur fi</b>ve')],
  ] as const;
  // An old browser marks nothing
  markWords(pairs)();
  expect(highlights.size).toBe(0);
  Object.assign(globalThis, { Highlight: Marks });
  Object.defineProperty(globalThis, 'CSS', { value: { highlights }, configurable: true });
  try {
    const stop = markWords(pairs);
    const marked = (name: string): string[] =>
      [...(highlights.get(name) ?? [])].map((range) => range.toString());
    expect(marked('meguri-gone')).toEqual(['red']);
    expect(marked('meguri-come').join('|')).toContain('blue');
    expect(marked('meguri-come').slice(1).join('').trim()).toBe('five');
    stop();
    expect(highlights.size).toBe(0);
  } finally {
    Reflect.deleteProperty(globalThis, 'Highlight');
    if (before === undefined) Reflect.deleteProperty(globalThis, 'CSS');
    else Object.defineProperty(globalThis, 'CSS', before);
  }
});
