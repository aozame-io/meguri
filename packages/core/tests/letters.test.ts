/** The same file, as other programs save it: with a sign at the start, with other ends of lines, in other letters. */
import { describe, expect, test } from 'bun:test';

import { readDiagram, writeDiagram } from '../src/file/open';
import { plain, type Diagram } from '../src/model';
import { uml } from './writtenThings';

const MARK = '\uFEFF';
const MERMAID = 'flowchart TD\n  A[始まり] --> B[(在庫)]\n';
const SQL =
  "CREATE TABLE 注文 (\n  id int PRIMARY KEY,\n  状態 text\n);\nCOMMENT ON TABLE 注文 IS '表';\n";
const own = writeDiagram(await readDiagram(MERMAID, { name: 'a.mmd' }), 'json');
const drawio = writeDiagram(await readDiagram(MERMAID, { name: 'a.mmd' }), 'drawio');
const FILES: readonly (readonly [name: string, text: string])[] = [
  ['own.megu', own],
  ['a.drawio', drawio],
  ['a.mmd', MERMAID],
  ['a.puml', uml('actor 客 <<人>>\n客 -> 店 : 買う')],
  ['mind.puml', '@startmindmap\n* 木\n** 枝 <<大>>\n@endmindmap\n'],
  ['a.sql', SQL],
  ['a.csv', '名前,数\n鉛筆,3\n'],
  ['a.md', `# 流れ\n\n本文\n\n\`\`\`mermaid\n${MERMAID}\`\`\`\n`],
  ['first.md', `\`\`\`mermaid\n${MERMAID}\`\`\`\n`],
];
/** What there is to read on the pages. */
const said = ({ pages }: Diagram): unknown =>
  pages.map(({ name, things, cells }) => ({
    name,
    rows: cells?.rows,
    words: things.map((thing) => [thing.kind, plain(thing.text)]),
  }));
const wide = (text: string, isBig: boolean): Uint8Array<ArrayBuffer> => {
  const bytes = new Uint8Array(text.length * 2);
  const view = new DataView(bytes.buffer);
  text.split('').forEach((_, i) => {
    view.setUint16(i * 2, text.codePointAt(i) ?? 0, !isBig);
  });
  return bytes;
};

describe.each(FILES)('%s', (name, text) => {
  test.each([
    ['a sign at the start', MARK + text],
    ['the ends of lines of Windows', text.replaceAll('\n', '\r\n')],
    ['both', MARK + text.replaceAll('\n', '\r\n')],
  ])('%s', async (_, other) => {
    const wanted = said(await readDiagram(text, { name }));
    expect(said(await readDiagram(other, { name }))).toEqual(wanted);
    expect(said(await readDiagram(new File([other], name)))).toEqual(wanted);
  });
});
test('Markdown keeps its sign and its ends when it is saved', async () => {
  const text = `${MARK}\`\`\`mermaid\r\nflowchart TD\r\n  A --> B\r\n\`\`\`\r\n`;
  expect(writeDiagram(await readDiagram(text, { name: 'a.md' }))).toBe(text);
  const named = `${MARK}# One\n\n${text.slice(1)}`;
  expect(writeDiagram(await readDiagram(named))).toBe(named);
});
test.each([
  ['UTF-16, as SQL Server saves it', false],
  ['UTF-16 the other way round', true],
])('%s', async (_, isBig) => {
  const wanted = said(await readDiagram(SQL, { name: 'a.sql' }));
  const file = new File([wide(MARK + SQL, isBig)], 'a.sql');
  expect(said(await readDiagram(file))).toEqual(wanted);
});
test('Shift_JIS, as old programs in Japan save it', async () => {
  // `CREATE TABLE 表 (id int);`
  const bytes = [...Buffer.from('CREATE TABLE '), 0x95, 0x5c, ...Buffer.from(' (id int);')];
  const { pages } = await readDiagram(new File([Uint8Array.from(bytes)], 'a.sql'));
  expect(pages[0]?.things.map((thing) => plain(thing.text))).toContain('表');
});
