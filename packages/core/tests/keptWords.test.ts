/** What a file says that we do not know of is still there after a small change next to it. */
import { expect, test } from 'bun:test';

import { withText } from '../src/editor/edits';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import { plain, type RichText } from '../src/model';
import { spliced } from '../src/runs';
import { thingId } from './ids';
import { BOX, cells, fileOf, vertex } from './samples';
import { open } from './toldEditor';

const escaped = (html: string): string =>
  html.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const holding = (html: string): string => fileOf(cells(vertex('s', escaped(html), 'html=1;', BOX)));

/** The HTML that a file has once its text was changed. */
async function edited(html: string, change: (text: RichText) => RichText): Promise<string> {
  const { editor } = open(await readDrawio(holding(html)));
  editor.edit((page) => {
    const text = page.things.find(({ id }) => id === 's')?.text ?? [];
    return withText(page, thingId('s'), change(text));
  });
  const out = writeDrawio(editor.diagram());
  const back = await readDrawio(out);
  expect(plain(back.pages[0]?.things.at(-1)?.text ?? [])).toBe(
    plain(editor.page().things.at(-1)?.text ?? []),
  );
  const found = /id="s"[^>]*?value="(?<value>[^"]*)"|value="(?<first>[^"]*)"[^>]*?id="s"/u.exec(
    out,
  );
  return (found?.groups?.['value'] ?? found?.groups?.['first'] ?? '')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&amp;', '&');
}
const swap =
  (from: string, to: string) =>
  (text: RichText): RichText => {
    const at = plain(text).indexOf(from);
    return spliced(text, [at, at + from.length], to);
  };

const CLASS =
  '<p style="margin:0px;margin-top:4px;text-align:center;"><b>Class</b></p><hr size="1"><p style="margin:0px;margin-left:4px;">+ field: Type</p>';
test('a word is changed in the HTML that was there', async () => {
  expect(await edited(CLASS, swap('field', 'name'))).toBe(CLASS.replace('field', 'name'));
  expect(await edited(CLASS, swap('Class', 'A & B'))).toBe(CLASS.replace('Class', 'A &amp; B'));
  const high = '<div style="line-height: 150%">One<br>Two</div>';
  expect(await edited(high, swap('Two', 'Two.'))).toBe(high.replace('Two', 'Two.'));
  expect(await edited(high, swap('One', ''))).toBe(high.replace('One', ''));
});
test('a table of one column stays a table', async () => {
  const table =
    '<table style="width: 100%;" cellpadding="0"><tbody><tr><td height="0%">MAX</td></tr><tr><td height="100%">&nbsp;</td></tr></tbody></table>';
  expect(await edited(table, swap('MAX', 'MIN'))).toBe(table.replace('MAX', 'MIN'));
});
test('what only looks like a tag stays', async () => {
  expect(await edited('<<use>><br>Feed', swap('Feed', 'Food'))).toBe('<<use>><br>Food');
});
test('part of the text gets another look, and all around it stays', async () => {
  const bold = (text: RichText): RichText =>
    text.flatMap((run) => {
      const [before, after] = run.text.split('field');
      return before === undefined || after === undefined
        ? [run]
        : [
            { ...run, text: before },
            { ...run, text: 'field', bold: true },
            { ...run, text: after },
          ];
    });
  expect(await edited(CLASS, bold)).toBe(CLASS.replace('field', '<b>field</b>'));
});

test('digits and signs of a file stay', async () => {
  const place = 'x="10" y="20" width="169.79999999999998" height="40"';
  const file = fileOf(cells(vertex('s', 'a', '', place))).replace(
    '<mxfile',
    '<mxfile compressed="false"',
  );
  const told = open(await readDrawio(file));
  told.commands.selectAll();
  told.commands.nudge({ x: 5, y: 0 });
  const out = writeDrawio(told.editor.diagram());
  expect(out).toContain('width="169.79999999999998"');
  expect(out).toContain('x="15"');
  expect(out).toContain('compressed="false"');
});
test('a word in one cell of a table leaves the sizes of the others', async () => {
  const part = (id: string, parent: string, style: string, place: string): string =>
    vertex(id, id, style, place).replace('parent="1"', `parent="${parent}"`);
  const row = 'shape=tableRow;horizontal=0;startSize=0;collapsible=0;fillColor=none;';
  const cell = 'shape=partialRectangle;html=1;connectable=0;overflow=hidden;';
  const table = [
    vertex(
      't',
      '',
      'shape=table;startSize=0;container=1;collapsible=0;childLayout=tableLayout;',
      'width="100.55555" height="40.33333"',
    ),
    part('r', 't', row, 'width="100.55555" height="40.33333"'),
    part('one', 'r', cell, 'width="50.4" height="40.33333"'),
    part('two', 'r', cell, 'x="50.4" width="50.7" height="40.33333"'),
  ].join('');
  const told = open(await readDrawio(fileOf(cells(table))));
  told.editor.edit((page) => withText(page, thingId('one'), [{ text: 'changed' }]));
  const out = writeDrawio(told.editor.diagram());
  expect(out).toContain('changed');
  expect(out.match(/<mxGeometry[^>]*>/gu)).toEqual(table.match(/<mxGeometry[^>]*>/gu));
});
