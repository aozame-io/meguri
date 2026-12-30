/** What a talk in Markdown says: nothing that is written in it gets lost on the way to the slides. */
import { expect, test } from 'bun:test';

import { assert, constantFrom, letrec, array, property, record, type Arbitrary } from 'fast-check';

import { outlineOf, type Part } from '../src/deck/outline';
import { plain } from '../src/model';

const partsIn = (text: string): Part[] =>
  outlineOf(`# Title\n\n${text}\n`).slides.flatMap(({ parts, columns }) =>
    [parts, ...columns.map((column) => column.parts)].flat(),
  );
const saidBy = (part: Part): string =>
  part.kind === 'text'
    ? plain(part.text)
    : part.kind === 'table'
      ? part.rows.map((row) => row.map(plain).join('|')).join('\n')
      : part.kind === 'diagram'
        ? part.text
        : `${part.address} ${part.alt}`;
const said = (text: string): string[] => partsIn(text).map(saidBy);

test('the paragraphs of a point are lines of their own', () => {
  expect(said('- one\n\n  two\n- three\n\n  > four')).toEqual(['one\ntwo\nthree\nfour']);
  expect(said('- one\n\n  ```js\n  a();\n  b();\n  ```')).toEqual(['one\na();\nb();']);
  const [part] = partsIn('1. one\n\n   two\n2. three');
  if (part?.kind !== 'text') throw new Error('no text');
  // Only the first has the number
  expect(part.text.filter(({ list }) => list === 'number').map(({ text }) => text)).toEqual([
    'one\n',
    'three',
  ]);
  expect(part.lines).toBe(3);
});
test('a quote keeps its lines, and what stands in it', () => {
  expect(said('> one\n>\n> two')).toEqual(['one\ntwo']);
  expect(said('> - one\n> - two')).toEqual(['one\ntwo']);
  expect(said('> ```sql\n> create table a (b int);\n> ```')).toEqual(['create table a (b int);']);
});
test('pictures, tables and diagrams in a list are drawn after it', () => {
  expect(partsIn('- ![what](a.png)\n- one').map(({ kind }) => kind)).toEqual(['text', 'picture']);
  expect(partsIn('- ![what](a.png)').at(-1)).toMatchObject({ kind: 'picture', alt: 'what' });
  const table = '- one\n\n  | a | b |\n  |---|---|\n  | 1 | 2 |';
  expect(said(table)).toEqual(['one', 'a|b\n1|2']);
  const flow = '- one\n  - two\n\n    ```mermaid\n    flowchart LR\n    ```';
  expect(said(flow)).toEqual(['one\ntwo', 'flowchart LR']);
});
test('the names of HTML for signs are signs, but not in code', () => {
  expect(said('&copy; &hearts; &amp; &#39;a&#39; &no;')).toEqual(["© ♥ & 'a' &no;"]);
  expect(said('`&lt;b&gt;`')).toEqual(['&lt;b&gt;']);
});
test('a comment in a list is for the speaker', () => {
  expect(outlineOf('# T\n\n- one <!-- slowly -->').slides[0]?.notes).toBe('slowly');
});

/** A piece of Markdown, with `@` for each word. */
type Blocks = { readonly block: string };
const { block }: { block: Arbitrary<string> } = letrec<Blocks>((tie) => {
  const inner = array(tie('block'), { minLength: 1, maxLength: 3 });
  const indented = (text: string, first: string): string =>
    text.replaceAll('\n', `\n${' '.repeat(first.length)}`);
  return {
    block: record({
      kind: constantFrom('words', 'strong', 'code', 'table', 'picture', 'list', 'number', 'quote'),
      inside: array(constantFrom('@', '*@*', '**@**', '`@`', '~~@~~', '[@](#a)'), {
        minLength: 1,
        maxLength: 3,
      }),
    }).chain(({ kind, inside }) => {
      const words = inside.join(' ');
      if (kind === 'list' || kind === 'number') {
        const sign = kind === 'list' ? '- ' : '1. ';
        return inner.map(
          (all) =>
            `${sign}${words}\n\n${' '.repeat(sign.length)}${indented(all.join('\n\n'), sign)}`,
        );
      }
      if (kind === 'quote')
        return inner.map((all) => `> ${all.join('\n\n').replaceAll('\n', '\n> ')}`);
      const plainBlocks = {
        words,
        strong: `#### ${words}`,
        code: '```js\n@\n@\n```',
        table: `| @ | ${words} |\n|---|---|\n| @ | @ |`,
        picture: `${words} ![@](a.png)`,
      };
      return constantFrom(plainBlocks[kind]);
    }),
  };
});
test('each word of any text is on a slide, and none is glued to another', () => {
  // oxlint-disable-next-line typescript/no-floating-promises -- it is no promise: the property has none in it
  assert(
    property(array(block, { minLength: 1, maxLength: 4 }), (blocks) => {
      let count = 0;
      const text = blocks.join('\n\n').replaceAll('@', () => `w${String((count += 1))}w`);
      const found = said(text).join('\n').match(/\S+/gu) ?? [];
      const words = found.flatMap((one) => one.split('|')).filter((one) => /^w\d+w$/u.test(one));
      expect(words.toSorted()).toEqual(
        Array.from({ length: count }, (_, i) => `w${String(i + 1)}w`).toSorted(),
      );
    }),
    { numRuns: 500 },
  );
});
