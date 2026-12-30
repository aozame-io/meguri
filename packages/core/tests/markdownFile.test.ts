/** Files of Markdown: their diagrams are changed as pages, and not a letter of the rest. */
import { describe, expect, test } from 'bun:test';

import { inserted, removed, withLook, withText } from '../src/editor/edits';
import { DiagramError } from '../src/file/error';
import { newShape } from '../src/file/fresh';
import { rewrittenMarkdown } from '../src/file/markdown';
import { readDiagram, writeDiagram } from '../src/file/open';
import { newDiagram, richOf } from '../src/model';
import { open, type Told } from './toldEditor';

const FLOW = '```mermaid\nflowchart LR\n  %% the way in\n  door[Door] --> hall\n```';
const CALLS = '```mermaid\nsequenceDiagram\n  Shop->>Bank: pay\n```';
const NOTE = `# A plan  \n\nWords\twith  odd   spaces. \n\n${FLOW}\n\n## Who *calls*\n\n${CALLS}\n\nThe end`;

const edited = async (text: string, change: (all: Told) => void): Promise<string> => {
  const all = open(await readDiagram(text, { name: 'a.md' }));
  change(all);
  return writeDiagram(all.editor.diagram());
};
const naming =
  (from: string, to: string) =>
  ({ editor, shape }: Told): void => {
    editor.edit((page) => withText(page, shape(from).id, richOf(to)));
  };

test('each diagram is a page, called as the heading above it', async () => {
  const { pages, format } = await readDiagram(NOTE);
  expect(format).toBe('md');
  expect(pages.map(({ name }) => name)).toEqual(['A plan', 'Who calls']);
  const twice = await readDiagram(`${FLOW}\n${FLOW}\n# Next\n${FLOW}\n${FLOW}`, { name: 'b.md' });
  expect(twice.pages.map(({ name }) => name)).toEqual(['Page-1', 'Page-2', 'Next', 'Next-2']);
});

describe('a diagram that cannot be read', () => {
  const text =
    '# One\n\n```mermaid\npie\n  "a" : 1\n  oh no\n```\n\n- so\n\n  ```mermaid\n  hologram\n  ```\n';
  test('stays in the text, and the file says where it is', async () => {
    const read = await readDiagram(text, { name: 'a.md' });
    expect(read.markdown?.unread).toEqual([
      { text: 'pie\n  "a" : 1\n  oh no', line: 3, lineInFile: 6 },
      { text: 'hologram', line: undefined, lineInFile: 11 },
    ]);
    expect(writeDiagram(read)).toBe(text);
  });
  test('is a page as soon as it is mended', async () => {
    const read = await readDiagram(text, { name: 'a.md' });
    const mended = rewrittenMarkdown(read, text.replace('  oh no\n', ''));
    expect(mended.pages.map(({ name }) => name)).toEqual(['One']);
    expect(mended.markdown?.unread?.map(({ lineInFile }) => lineInFile)).toEqual([10]);
  });
});

describe('what nobody changed is written as it was', () => {
  test.each([
    ['a note', NOTE],
    ['the line ends of Windows', NOTE.replaceAll('\n', '\r\n')],
    ['both line ends', NOTE.replace('\n\n', '\r\n\r\n')],
    ['spaces at the end, and empty lines', `\n\n${FLOW}\n  \n\n\n`],
    ['a sign at the beginning that says how it is written', `\uFEFF${NOTE}`],
    ['nothing in it', ''],
    ['only words', 'Just words\n\n- [ ] one\n\n| a | b |\n|---|---|\n'],
    ['a head of settings', `---\ntitle: x\n---\n${FLOW}\n`],
    [
      'a block in a list, with an empty line',
      `1. so\n\n   ${CALLS.replace('\n  S', '\n\n  S').replaceAll('\n', '\n   ')}\n2. on\n`,
    ],
    ['waves around it', FLOW.replaceAll('```', '~~~~')],
    ['more said behind the name', FLOW.replace('mermaid', 'mermaid title="x" {1}')],
    ['a diagram that ends with an empty line', FLOW.replace('\n```', '\n\n\n```')],
    [
      'kinds and lines that cannot be read',
      '```mermaid\ngitGraph\n  commit\n```\n```mermaid\ngraph TD\n  a b c -\n```\n',
    ],
    ['one that never ends', '```mermaid\ngraph TD\n  a --> b\n'],
    ['one that is empty', '```mermaid\n```\n'],
  ])('%s', async (_, text) => {
    expect(writeDiagram(await readDiagram(new Blob([text]), { name: 'a.md' }))).toBe(text);
    expect(writeDiagram(await readDiagram(text, { name: 'A.MARKDOWN' }))).toBe(text);
  });
  test('also where a shape was only moved or got a shadow', async () => {
    const text = await edited(NOTE, ({ editor, shape, commands }) => {
      editor.select([shape('Door').id]);
      commands.nudge({ x: 30, y: 10 });
      editor.edit((page) => withLook(page, [shape('Door').id], { shadow: true }));
    });
    expect(text).toBe(NOTE);
  });
  test('and after a change was taken back', async () => {
    const text = await edited(NOTE, (all) => {
      naming('Door', 'Gate')(all);
      all.editor.undo();
    });
    expect(text).toBe(NOTE);
  });
});

test('a code block that shows how one is written is none', async () => {
  const shown = `\`\`\`\`md\n${FLOW}\n\`\`\`\`\n`;
  const { pages, markdown } = await readDiagram(`${shown}${CALLS}`);
  expect(pages).toHaveLength(1);
  expect(markdown?.parts).toEqual([shown, '']);
});

describe('a change on a page', () => {
  test('is written in its own diagram only', async () => {
    expect(await edited(NOTE, naming('Door', 'Gate'))).toBe(NOTE.replace('[Door]', '[Gate]'));
    const second = await edited(NOTE, (all) => {
      all.editor.showPage(all.editor.diagram().pages[1]?.id ?? '');
      naming('Bank', 'Till')(all);
    });
    expect(second).toBe(NOTE.replace('Bank', 'Till'));
  });
  test('keeps the line ends of Windows, and what stands before each line of a list', async () => {
    const windows = NOTE.replaceAll('\n', '\r\n');
    expect(await edited(windows, naming('Door', 'Gate'))).toBe(windows.replace('Door', 'Gate'));
    const list = `- so\n\n  ${FLOW.replaceAll('\n', '\n  ')}\n- on\n`;
    expect(await edited(list, naming('Door', 'Gate'))).toBe(list.replace('Door', 'Gate'));
    const added = await edited(list, ({ commands }) => {
      commands.add('rectangle', { x: 60, y: 20 });
    });
    expect(
      added
        .split('\n')
        .slice(2, -3)
        .every((line) => line.startsWith('  ')),
    ).toBe(true);
  });
  test('does not make a flowchart of another kind when something stands beside it', async () => {
    const text = await edited(CALLS, ({ editor }) => {
      const far = newShape('cloud', editor.layer(), { x: 900, y: 900, width: 80, height: 40 });
      editor.edit((page) => inserted(page, [{ ...far, text: richOf('far') }]));
    });
    expect(text).toBe(CALLS);
  });
  test('can be read again, and changed again', async () => {
    const once = await edited(NOTE, naming('Door', 'Gate'));
    expect(await edited(once, naming('Gate', 'Door'))).toBe(NOTE);
  });
});

describe('pages', () => {
  test('that are new come at the end', async () => {
    const add = ({ editor, commands }: Told): void => {
      editor.addPage('More');
      commands.add('rectangle', { x: 60, y: 20 });
    };
    expect(await edited(NOTE, add)).toBe(
      `${NOTE}\n\n\`\`\`mermaid\nflowchart TD\n  n1[" "]\n\`\`\`\n`,
    );
    // The page of a file without a diagram is one of them
    expect(
      await edited('Words\n', ({ commands }) => {
        commands.add('rectangle', { x: 60, y: 20 });
      }),
    ).toStartWith('Words\n\n```mermaid\nflowchart TD\n');
  });
  test('that are empty add nothing', async () => {
    expect(await edited(NOTE, ({ editor }) => editor.addPage('More'))).toBe(NOTE);
  });
  test('that are gone, or empty now, take their diagram with them', async () => {
    const left = NOTE.replace(FLOW, '');
    const gone = await edited(NOTE, ({ editor }) => editor.removePage(editor.page().id));
    expect(gone).toBe(left);
    const empty = await edited(NOTE, ({ editor, things }) => {
      const ids = things().flatMap(({ id, kind }) => (kind === 'layer' ? [] : [id]));
      editor.edit((page) => removed(page, ids));
    });
    expect(empty).toBe(left);
  });
});

test('a drawing that began here is written as its diagrams', async () => {
  const all = open(newDiagram('One'));
  all.commands.add('rectangle', { x: 60, y: 20 });
  expect(writeDiagram(all.editor.diagram(), 'md')).toBe(
    '```mermaid\nflowchart TD\n  n1[" "]\n```\n',
  );
  expect(writeDiagram(newDiagram('One'), 'md')).toBe('');
});
test('a file in another writing is not opened: it could not be written back', async () => {
  const wrong = new Blob([new Uint8Array([0x23, 0x20, 0x83, 0x81, 0x83, 0x82])]);
  const failed = await readDiagram(wrong, { name: 'a.md' }).catch((error: unknown) => error);
  expect(failed).toBeInstanceOf(DiagramError);
});

test('a file of MDX is known by its name, and stays one', async () => {
  const text = "import A from './a'\n\n<A>\n```mermaid\ngraph TD\n  a --> b\n```\n</A>\n";
  const diagram = await readDiagram(text, { name: 'a.mdx' });
  expect(diagram.markdown?.isMdx).toBe(true);
  expect(diagram.pages).toHaveLength(1);
  const next = rewrittenMarkdown(diagram, `${text}\nMore\n`);
  expect(next.markdown?.isMdx).toBe(true);
  expect(writeDiagram(next)).toBe(`${text}\nMore\n`);
});
