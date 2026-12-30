/** A text of MDX in blocks: the code in it is found, and never run. */
import { describe, expect, test } from 'bun:test';

import { array, assert, constantFrom, property } from 'fast-check';

import { blocksOf, lexerOf, sourceOf } from '../src/markdownBlocks';
import { readMdx } from '../src/mdx';

const read = lexerOf(readMdx);
const blocks = (source: string) => blocksOf(source, read);
const kindsOf = (source: string): string[] =>
  blocks(source).all.map(({ text, token }) => `${token?.type ?? ''}: ${text}`);

const PARTS = [
  '',
  "import A from './a'",
  'export const a = {',
  `  b: \`\${c}\`,`,
  '};',
  '<Note type="info">',
  `  <Tab title={\`a \${b} }\`}>`,
  '  </Tab>',
  '</Note>',
  '<Foo',
  '/>',
  '{/* said */}',
  '{a.map((b) => (',
  "  <li>Don't {b}</li>",
  '))}',
  'Words <b>and</b> {more} `{` \\{ a < b',
  '- one',
  '    - two',
  '> said',
  '| a | b |',
  '| - | - |',
  '```mermaid',
  '    ```js',
  '```',
  '# Head {1}',
];
test('together they are the text again, whatever is written', () => {
  const source = array(constantFrom(...PARTS), { maxLength: 14 }).map((lines) => lines.join('\n'));
  // oxlint-disable-next-line typescript/no-floating-promises -- it is no promise: the property has none in it
  assert(
    property(source, (text) => {
      expect(
        readMdx(text)
          .map(({ raw }) => raw)
          .join(''),
      ).toBe(text);
      expect(sourceOf(blocks(text))).toBe(text);
    }),
    { numRuns: 1000 },
  );
});

describe('blocks', () => {
  test('the code at the top is one, also with an empty line in brackets', () => {
    expect(
      kindsOf(
        "import A from './a';\nimport B from './b';\n\nexport const c = {\n\n  d: 1,\n};\n\n# E",
      ),
    ).toEqual([
      "mdx: import A from './a';\nimport B from './b';",
      'mdx: export const c = {\n\n  d: 1,\n};',
      'heading: # E',
    ]);
  });
  test('tags stand alone, and what is between them is Markdown', () => {
    const before = '<Note\n  type="info"\n  on={() => { a > b; }}\n>';
    expect(
      kindsOf(`${before}\nWords\n</Note>\n<Tabs>\n  - a\n  - b\n</Tabs>\n\n{/* said */}\n`),
    ).toEqual([
      `mdx: ${before}`,
      'paragraph: Words',
      'mdx: </Note>',
      'mdx: <Tabs>',
      'list:   - a\n  - b',
      'mdx: </Tabs>',
      'mdx: {/* said */}',
    ]);
  });
  test('a closing tag ends a quote and a table', () => {
    expect(kindsOf('> a\n</A>\n| a |\n| - |\n| b |\n</B>')).toEqual([
      'blockquote: > a',
      'mdx: </A>',
      'table: | a |\n| - |\n| b |',
      'mdx: </B>',
    ]);
  });
  test('a diagram is one also far within tags', () => {
    const [, block] = blocks(
      '<Tab>\n    ```mermaid\n    graph TD\n      a --> b\n    ```\n</Tab>',
    ).all;
    expect(block?.token).toMatchObject({ lang: 'mermaid', text: 'graph TD\n  a --> b' });
  });
  test('code that is not closed yet takes no more than its paragraph', () => {
    expect(kindsOf('{a.map(\n\n# B')).toEqual(['paragraph: {a.map(', 'heading: # B']);
    expect(kindsOf('export const a = {\n\n# B')).toEqual([
      'mdx: export const a = {',
      'heading: # B',
    ]);
  });
});
test('code within words is found, and what only looks like it is not', () => {
  const [token] = readMdx('A <b>c</b> {d + "}"} `{e}` \\{f 1 < 2 and 3 > 2');
  const inner = token !== undefined && 'tokens' in token ? (token.tokens ?? []) : [];
  expect(inner.filter(({ type }) => type === 'mdx').map(({ raw }) => raw)).toEqual([
    '<b>',
    '</b>',
    '{d + "}"}',
  ]);
});
test('a long text with nothing closed is read at once', () => {
  const start = performance.now();
  readMdx('`${ <a {b '.repeat(2000));
  readMdx('<a>\n{b\nc\n'.repeat(500));
  expect(performance.now() - start).toBeLessThan(2000);
});
