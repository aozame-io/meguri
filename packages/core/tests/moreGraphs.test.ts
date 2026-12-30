/** The kinds of Mermaid with lines between named things, and those that are laid out by their text. */
import { describe, expect, test } from 'bun:test';

import { inserted, moved, removed, withText } from '../src/editor/edits';
import { newLine, newShape } from '../src/file/fresh';
import { diagramFromText, readDiagram, writeDiagram } from '../src/index';
import { endAt, richOf, type Shape } from '../src/model';
import { thingId } from './ids';
import { moreEdits } from './moreEdits';
import { told, type Told } from './toldEditor';

const GIT =
  'gitGraph\n  commit id: "Alpha"\n  commit id: "Beta" tag: "v1"\n  branch develop\n  commit\n  commit id: "Work" type: HIGHLIGHT\n  checkout main\n  branch "fix 1" order: 3\n  commit id: "Fix"\n  checkout main\n  merge develop id: "M"\n  cherry-pick id: "Fix"\n  commit';
const ARCHITECTURE =
  'architecture-beta\n  group api(cloud)[API]\n  group priv[Private] in api\n  service db(database)[Database] in priv\n  service disk(disk)[Storage] in api\n  service server(server)[Server] in api\n  service out[Outside]\n  junction mid\n  db:L -- R:server\n  disk:T -[uses]-> B:server\n  server:L --> R:mid\n  mid:T <-- B:out\n  align row db server';
const BLOCK =
  'block\ncolumns 3\n  a["A one"]:2 b(("B"))\n  block:g["Group"]:2\n    columns 2\n    c d\n    e:2\n  end\n  space\n  f<["go"]>(right) h["H"] --> a\n  c -- "said" --> d\n  style a fill:#969,stroke:#333';
const REQUIREMENT =
  'requirementDiagram\n  requirement test_req {\n    id: 1\n    text: the test text.\n    risk: high\n    verifymethod: test\n  }\n  element test_entity {\n    type: simulation\n    docref: "a/b"\n  }\n  test_entity - satisfies -> test_req';
const SANKEY =
  'sankey\n\nCoal,Electricity,12.5\n"Wind, sea",Electricity,4\nElectricity,Homes,10\nElectricity,Losses,6.5';
const ALL = { GIT, ARCHITECTURE, BLOCK, REQUIREMENT, SANKEY };
diagramFromText(SANKEY);

const after = (text: string, change: (all: Told) => void): string => {
  const all = told(text);
  change(all);
  return all.text();
};
const write = (from: string, to: string) => (all: Told) => {
  all.editor.edit((page) => withText(page, all.shape(from).id, richOf(to)));
};
const remove = (name: string) => (all: Told) => {
  all.editor.edit((page) => removed(page, [all.shape(name).id]));
};
const groupIn = (all: Told): Shape => {
  const found = all.things().find((one) => one.told?.text !== undefined);
  if (found?.kind !== 'shape') throw new Error('no text');
  return found;
};
const join = (from: string, to: string, label: string) => (all: Told) => {
  const line = newLine(
    groupIn(all).id,
    endAt(all.shape(from).id),
    endAt(all.shape(to).id),
    'around',
  );
  all.editor.edit((page) => inserted(page, [{ ...line, text: richOf(label) }]));
};
const put = (form: string, label: string) => (all: Told) => {
  const box = { x: 900, y: 300, width: 100, height: 60 };
  const shape = { ...newShape(form, groupIn(all).id, box), id: thingId('new') };
  all.editor.edit((page) => inserted(page, [{ ...shape, text: richOf(label) }]));
};

describe('each of them', () => {
  test.each(Object.entries(ALL))('%s stays as it is when nothing changes', (_, text) => {
    expect(after(text, () => undefined)).toBe(text);
  });
  test.each(Object.entries(ALL))('%s comes back from a file', async (_, text) => {
    const opened = await readDiagram(text);
    const again = await readDiagram(writeDiagram(opened));
    expect(writeDiagram(again)).toBe(writeDiagram(opened));
    expect(again.pages[0]?.things.some((one) => one.told?.text === text)).toBe(true);
  });
  test.each([
    ['gitGraph', 'gitGraph\n  checkout nowhere'],
    ['architecture', 'architecture-beta\n  service a in nowhere'],
    ['block', 'block\n  a --> --> b'],
    ['requirementDiagram', 'requirementDiagram\n  a - eats -> b'],
    ['sankey', 'sankey\na,b'],
    ['a sankey that goes round', 'sankey\na,a,1'],
  ])('%s says which line it cannot read', (_, text) => {
    expect(() => diagramFromText(text)).toThrow('2');
  });
});

describe('a git graph', () => {
  test('calls a branch and a commit by their new names wherever they are named', () => {
    expect(after(GIT, write('develop', 'next'))).toBe(GIT.replaceAll('develop', 'next'));
    expect(after(GIT, write('Fix', 'Mend'))).toBe(GIT.replaceAll('"Fix"', '"Mend"'));
  });
  test('gets another commit at the end, and loses a tag', () => {
    expect(after(GIT, put('ellipse', 'Last'))).toBe(`${GIT}\n  commit id: "Last"`);
    expect(after(GIT, remove('v1'))).toBe(GIT.replace('"v1"', '""'));
  });
  test('takes the name of its first branch from the settings', () => {
    const text = `%%{init: {'gitGraph': {'mainBranchName': 'trunk'}}}%%\ngitGraph\n  commit\n  branch a\n  checkout trunk`;
    expect(told(text).shape('trunk').text).toEqual(richOf('trunk'));
  });
});

describe('an architecture', () => {
  test('puts each one on the side that the line says', () => {
    const { shape } = told(ARCHITECTURE);
    expect(shape('Server').box.x).toBeLessThan(shape('Private').box.x);
    expect(shape('Storage').box.y).toBeGreaterThan(shape('Server').box.y);
  });
  test('gets new services, lines and names', () => {
    expect(after(ARCHITECTURE, put('cylinder', 'Backup'))).toBe(
      `${ARCHITECTURE}\n  service n1(database)[Backup]`,
    );
    expect(after(ARCHITECTURE, write('Server', 'Web (1)'))).toBe(
      ARCHITECTURE.replace('[Server]', '[Web (1)]'),
    );
    expect(after(ARCHITECTURE, join('Outside', 'Storage', 'reads'))).toMatch(
      /\n {2}out:[LRTB] -\[reads\]-> [LRTB]:disk$/u,
    );
  });
  test('loses the lines of what is taken away', () => {
    const now = after(ARCHITECTURE, remove('Database'));
    expect(now).not.toContain('db');
    expect(now).toContain('disk:T -[uses]-> B:server');
  });
});

describe('a block diagram', () => {
  test('gets new words, and lines of their own', () => {
    expect(after(BLOCK, write('d', 'Dee'))).toBe(BLOCK.replace('c d\n', 'c d["Dee"]\n'));
    expect(after(BLOCK, join('A one', 'd', ''))).toBe(`${BLOCK}\n  a --> d`);
  });
  test('keeps the block when only the line from it goes', () => {
    const now = after(BLOCK, (all) => {
      const line = all.lines().find((one) => one.from.thing === all.shape('H').id);
      all.editor.edit((page) => removed(page, [line?.id ?? all.shape('H').id]));
    });
    expect(now).toContain('h["H"]');
    expect(now).not.toContain('h["H"] -->');
  });
  test('changes the order when one is moved', () => {
    const now = after('block\n  a b c', (all) => {
      all.editor.edit((page) => moved(page, [all.shape('a').id], { x: 400, y: 0 }));
    });
    expect(now).toBe('block\n  b c\n  a');
  });
});

describe('a requirement diagram', () => {
  test('gets what is written in a box', () => {
    const box =
      '«Requirement»\ntest_req\nID: 1\nText: the test text.\nRisk: high\nVerification: test';
    const next = box
      .replace('high', 'low')
      .replace('ID: 1', 'ID: 1.2')
      .replace('\nVerification: test', '');
    expect(after(REQUIREMENT, write(box, next))).toBe(
      REQUIREMENT.replace('high', 'low')
        .replace('id: 1', 'id: "1.2"')
        .replace('\n    verifymethod: test', ''),
    );
    expect(after(REQUIREMENT, write(box, box.replace('test_req', 'speed')))).toBe(
      REQUIREMENT.replaceAll('test_req', 'speed'),
    );
  });
});

describe('a sankey diagram', () => {
  test('calls one by its new name in all rows, and gets rows for new lines', () => {
    expect(after(SANKEY, write('Electricity', 'Power'))).toBe(
      SANKEY.replaceAll('Electricity', 'Power'),
    );
    expect(after(SANKEY, join('Coal', 'Homes', '3'))).toBe(`${SANKEY}\nCoal,Homes,3`);
    expect(after(SANKEY, remove('Losses'))).toBe(SANKEY.replace('\nElectricity,Losses,6.5', ''));
  });
});

describe('after any edits the text can be read, and says all that it can', () => {
  test.each(Object.entries(ALL))('%s', (_, text) => {
    moreEdits(text, undefined, false);
  });
});

test('a sankey diagram that goes round over several is told at the line that closes it', () => {
  const open = 'sankey\na,b,1\nb,c,1\na,c,1\nc,d,1';
  expect(() => diagramFromText(open)).not.toThrow();
  expect(() => diagramFromText(`${open}\nd,b,1`)).toThrow('line 6');
});
