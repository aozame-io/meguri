/** The text of a file of Markdown is rewritten as a whole: the drawing follows it, and loses no more than was changed. */
import { describe, expect, test } from 'bun:test';

import { array, assert, property, constantFrom, tuple } from 'fast-check';

import { PageId, sure } from '../src/brands';
import { withText } from '../src/editor/edits';
import { pagesInMarkdown, readMarkdown, rewrittenMarkdown } from '../src/file/markdown';
import { readDiagram, writeDiagram } from '../src/file/open';
import { richOf, type Diagram } from '../src/model';
import { open } from './toldEditor';

const FLOW = '```mermaid\nflowchart LR\n  %% the way in\n  door[Door] --> hall\n```';
const CALLS = '```mermaid\nsequenceDiagram\n  Shop->>Bank: pay\n```';
const NOTE = `# A plan\n\nWords.\n\n${FLOW}\n\n## Who calls\n\n${CALLS}\n\nThe end\n`;

const read = async (text: string): Promise<Diagram> => readDiagram(text, { name: 'a.md' });
const names = ({ pages }: Diagram): string[] => pages.map(({ name }) => name);

describe('the drawing after the text was rewritten', () => {
  test('is the same one when nothing was changed', async () => {
    const before = await read(NOTE);
    expect(rewrittenMarkdown(before, NOTE)).toBe(before);
  });
  test('keeps what is on the pages when only words were changed', async () => {
    const before = await read(NOTE);
    const text = NOTE.replace('Words.', 'Other words.').replace('A plan', 'The plan');
    const after = rewrittenMarkdown(before, text);
    expect(writeDiagram(after)).toBe(text);
    expect(names(after)).toEqual(['The plan', 'Who calls']);
    expect(after.pages.map(({ id }) => id)).toEqual(before.pages.map(({ id }) => id));
    expect(after.pages.every(({ things }, i) => things === before.pages[i]?.things)).toBe(true);
  });
  test('keeps what was changed on a page before', async () => {
    const { editor, shape } = open(await read(NOTE));
    editor.edit((page) => withText(page, shape('Door').id, richOf('Gate')));
    const text = writeDiagram(editor.diagram());
    expect(text).toContain('door[Gate]');
    const after = rewrittenMarkdown(editor.diagram(), text.replace('Words.', 'More.'));
    expect(after.pages[0]?.things).toBe(editor.diagram().pages[0]?.things);
    expect(writeDiagram(after)).toBe(text.replace('Words.', 'More.'));
  });
  test('draws the diagram that was changed on the same page', async () => {
    const before = await read(NOTE);
    const after = rewrittenMarkdown(before, NOTE.replace('door[Door]', 'door[Gate]'));
    expect(after.pages.map(({ id }) => id)).toEqual(before.pages.map(({ id }) => id));
    expect(after.pages[1]?.things).toBe(before.pages[1]?.things);
    expect(after.pages[0]?.things).not.toBe(before.pages[0]?.things);
  });
  test('follows diagrams that change places, come and go', async () => {
    const before = await read(NOTE);
    const [flow, calls] = before.pages.map(({ id }) => id);
    const turned = rewrittenMarkdown(before, `${CALLS}\n\n${FLOW}\n`);
    expect(turned.pages.map(({ id }) => id)).toEqual([
      sure(PageId, calls ?? ''),
      sure(PageId, flow ?? ''),
    ]);
    const more = rewrittenMarkdown(before, `${NOTE}\n# New\n\n${FLOW.replace('door', 'gate')}\n`);
    expect(names(more)).toEqual(['A plan', 'Who calls', 'New']);
    expect(new Set(more.pages.map(({ id }) => id)).size).toBe(3);
    expect(names(rewrittenMarkdown(before, NOTE.replace(FLOW, '')))).toEqual(['Who calls']);
    expect(rewrittenMarkdown(before, 'Only words').pages).toHaveLength(1);
  });
  test('leaves a diagram that is half written in the text', async () => {
    const text = NOTE.replace('--> hall', '-- hall[');
    const after = rewrittenMarkdown(await read(NOTE), text);
    expect(names(after)).toEqual(['Who calls']);
    expect(writeDiagram(after)).toBe(text);
  });
});

describe('a field knows only one end of a line', () => {
  const typedIn = (text: string): string => text.replaceAll('\r\n', '\n');
  test('those of the file stay', async () => {
    const source = NOTE.replaceAll('\n', '\r\n');
    const before = await read(source);
    expect(rewrittenMarkdown(before, typedIn(source))).toBe(before);
    const after = rewrittenMarkdown(before, NOTE.replace('Words.', 'One\ntwo'));
    expect(writeDiagram(after)).toBe(source.replace('Words.', 'One\r\ntwo'));
  });
  test('and a line after the last one ends as those before it', async () => {
    const after = rewrittenMarkdown(await read('a\r\nb'), 'a\nb\nc');
    expect(writeDiagram(after, 'md')).toBe('a\r\nb\r\nc');
  });
  test('also where both are in one file', async () => {
    const source = NOTE.replace('\n\n', '\r\n\n').replace('The end\n', 'The end\r\n');
    const after = rewrittenMarkdown(await read(source), NOTE.replace('Words.', 'Letters.'));
    expect(writeDiagram(after)).toBe(source.replace('Words.', 'Letters.'));
  });
  test('whatever is written, the file says what was typed', () => {
    const line = constantFrom('', 'a', '# b', '```mermaid', '```', 'flowchart LR', 'a --> b');
    const text = array(tuple(line, constantFrom('\n', '\r\n')), { maxLength: 14 }).map((lines) =>
      lines.flat().join(''),
    );
    const typed = array(line, { maxLength: 14 }).map((lines) => lines.join('\n'));
    // oxlint-disable-next-line typescript/no-floating-promises -- it is no promise: the property has none in it
    assert(
      property(text, typed, (source, next) => {
        const before = readMarkdown(source);
        const after = rewrittenMarkdown(before, next);
        expect(typedIn(writeDiagram(after, 'md'))).toBe(next);
        expect(writeDiagram(rewrittenMarkdown(before, typedIn(source)), 'md')).toBe(source);
      }),
    );
  });
});

test('the pages are known by the text of their diagrams, also after they were changed', async () => {
  const { editor, shape } = open(await read(NOTE));
  editor.edit((page) => withText(page, shape('Door').id, richOf('Gate')));
  const pages = pagesInMarkdown(editor.diagram());
  expect([...pages.values()].map(({ name }) => name)).toEqual(['A plan', 'Who calls']);
  expect([...pages.keys()][0]).toContain('door[Gate]');
});
