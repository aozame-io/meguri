/** The kinds of Mermaid that show what something is made of: fields, areas, trees, sets, causes and maps. */
import { describe, expect, test } from 'bun:test';

import { inserted, moved, patched, removed, withText } from '../src/editor/edits';
import { newShape } from '../src/file/fresh';
import { diagramFromText, readDiagram, writeDiagram } from '../src/index';
import { richOf, type Shape } from '../src/model';
import { thingId } from './ids';
import { moreEdits } from './moreEdits';
import { told, type Told } from './toldEditor';

const PACKET =
  'packet\ntitle UDP\n+16: "Source"\n16-31: "Target"\n32: "A"\n33-79: "Long one"\n%% rest\n80-95: "Sum"';
const RADAR =
  'radar-beta\n  title Food\n  axis a["Taste"], b["Price"]\n  axis c\n  curve one["Place A"]{4, 3, 2}, two{b: 3, a: 4.5, c: 1}\n  graticule polygon\n  max 5';
const TREEMAP =
  'treemap-beta\n"Budget"\n    "Work"\n        "Pay": 700\n        "Tools": 200:::big\n    "Ads", 40\n"Other"\n    "Rent": 1,000\nclassDef big fill:#f96';
const TREE =
  'treeView-beta\n    src/\n        App.tsx :::highlight ## main one\n        "a b.js"\n        lib/\n            x.ts\n    package.json ## what it needs';
const DRAWN =
  'treeView-beta\n├── src/\n│   ├── App.tsx\n│   └── index.ts ## entry\n├── .env\n└── README.md';
const VENN =
  'venn-beta\n  title "Teams"\n  set A["Front"]:20\n    text A1["React"]\n  set B\n  set C["Ops"]\n  union A,B["APIs"]:3\n  union A,B,C\n    text X1\ntext B,C t2["both"]\n  style A,B color:#333';
const FISHBONE =
  'ishikawa-beta\n    Blurry\n    Process\n        Focus\n        Speed\n    User\n        Hands\n            Cold\n    Gear';
const CYNEFIN =
  'cynefin-beta\n  title Work\n  complex\n    "Look"\n    "Try it"\n  clear "Restart" "Fix"\n  chaotic\n  confusion\n    "Unknown"\n  complex --> clear : "found"\n  clear --> chaotic';
const WARDLEY =
  'wardley-beta\ntitle Tea\nanchor Business [0.95, 0.63]\ncomponent Cup of Tea [0.79, 0.61] label [-50, 10]\ncomponent "Hot (w)" [0.52, 0.80] (buy) (inertia)\ncomponent Kettle [0.43, 0.35]\nBusiness -> Cup of Tea\nCup of Tea -> "Hot (w)"; needs\n"Hot (w)" +\'heat\'> Kettle\nevolve Kettle 0.62\npipeline Kettle {\n  component Gas [0.3]\n  component "El" [0.6]\n}\nnote "Go on" [0.30, 0.49]\nannotations [0.1, 0.9]\nannotation 1,[0.5, 0.5] "Mark"';
const ALL = { PACKET, RADAR, TREEMAP, TREE, DRAWN, VENN, FISHBONE, CYNEFIN, WARDLEY };
diagramFromText(PACKET);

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
const put = (form: string, label: string) => (all: Told) => {
  const box = { x: 900, y: 300, width: 100, height: 60 };
  const shape = { ...newShape(form, groupIn(all).id, box), id: thingId('new') };
  all.editor.edit((page) => inserted(page, [{ ...shape, text: richOf(label) }]));
};

const move = (name: string, x: number, y: number) => (all: Told) => {
  all.editor.edit((page) => moved(page, [all.shape(name).id], { x, y }));
};
/** What is drawn for a statement that has no words of its own to find it by. */
const keyed = (all: Told, key: string): Shape => {
  const found = all.things().find((one) => one.told?.key === key);
  if (found?.kind !== 'shape') throw new Error(`no ${key}`);
  return found;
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
    ['packet', 'packet\n0-x: "a"'],
    ['radar', 'radar-beta\n  axes a'],
    ['treemap', 'treemap-beta\n  Bare: 1'],
    ['a tree that is drawn in one line only', 'treeView-beta\n  a\n├── b'],
    ['venn', 'venn-beta\n  union A,B'],
    ['cynefin', 'cynefin-beta\n  simple'],
    ['wardley', 'wardley-beta\nevolve Nobody 0.3'],
  ])('%s says which line it cannot read', (_, text) => {
    expect(() => diagramFromText(text)).toThrow('2');
  });
});

describe('a packet', () => {
  test('counts the bits again when a field goes or gets wider', () => {
    expect(after(PACKET, remove('A'))).toBe(
      PACKET.replace('32: "A"\n', '').replace('33-79', '32-78').replace('80-95', '79-94'),
    );
    const now = after('packet\n0-7: "a"\n8-15: "b"', (all) => {
      const { id, box } = all.shape('a');
      all.editor.edit((page) =>
        patched(page, [id], (one) =>
          one.kind === 'shape' ? { ...one, box: { ...box, width: box.width * 2 } } : one,
        ),
      );
    });
    expect(now).toBe('packet\n0-15: "a"\n16-23: "b"');
  });
});

describe('a radar', () => {
  test('gets the value to which a dot is dragged, and new names', () => {
    const now = after(RADAR, (all) => {
      const { id } = keyed(all, 'value 0 0 3');
      all.editor.edit((page) => moved(page, [id], { x: 0, y: 40 }));
    });
    expect(now).toMatch(/\{(?:3|2)(?:\.\d+)?, 3, 2\}/u);
    expect(after(RADAR, write('Taste', 'Look'))).toBe(RADAR.replace('Taste', 'Look'));
  });
});

describe('a treemap', () => {
  test('gets another name and number, and loses all that lies in a part', () => {
    expect(after(TREEMAP, write('Pay\n700', 'Wages\n650'))).toBe(
      TREEMAP.replace('"Pay": 700', '"Wages": 650'),
    );
    expect(after(TREEMAP, remove('Work'))).toBe(
      'treemap-beta\n"Budget"\n    "Ads", 40\n"Other"\n    "Rent": 1,000\nclassDef big fill:#f96',
    );
  });
});

describe('a tree of files', () => {
  test('loses a folder with all in it, and calls a file by its new name', () => {
    expect(after(TREE, remove('src/'))).toBe('treeView-beta\n    package.json ## what it needs');
    expect(after(TREE, write('package.json', 'bun.lock'))).toBe(
      TREE.replace('package.json', 'bun.lock'),
    );
    expect(after(TREE, write('main one', 'start'))).toBe(TREE.replace('main one', 'start'));
  });
  test('keeps its drawn lines as long as it can', () => {
    expect(after(DRAWN, write('App.tsx', 'Main.tsx'))).toBe(DRAWN.replace('App', 'Main'));
  });
});

describe('a venn diagram', () => {
  test('gets names, sets and words', () => {
    expect(after(VENN, write('Ops', 'Run'))).toBe(VENN.replace('Ops', 'Run'));
    expect(after(VENN, write('React', 'Views'))).toBe(VENN.replace('React', 'Views'));
    expect(after(VENN, put('ellipse', 'New'))).toContain('set New');
  });
  test('shows words where sets meet, although no union says so', () => {
    expect(told(VENN).shape('both').box.width).toBeGreaterThan(0);
  });
  test('loses all that is said of a set', () => {
    const now = after(VENN, (all) => {
      const { id } = keyed(all, 'C');
      all.editor.edit((page) => removed(page, [id]));
    });
    expect(now).not.toMatch(/\bC\b/u);
  });
});

describe('causes and effects', () => {
  test('get new words, and keep what was below a cause that is gone', () => {
    expect(after(FISHBONE, write('Blurry', 'Dark'))).toBe(FISHBONE.replace('Blurry', 'Dark'));
    // What was below it is still on the page
    expect(after(FISHBONE, remove('Hands'))).toBe(
      FISHBONE.replace('\n        Hands\n            Cold', '\n      Cold'),
    );
  });
});

describe('a cynefin map', () => {
  test('says where a card is after it was dragged', () => {
    const all = told(CYNEFIN);
    const [from, to] = [all.shape('Look'), all.shape('Restart')].map(({ parent }) =>
      all.things().find(({ id }) => id === parent),
    );
    if (from?.kind !== 'shape' || to?.kind !== 'shape') throw new Error('no parts');
    move('Look', to.box.x - from.box.x, to.box.y - from.box.y)(all);
    expect(all.text()).not.toMatch(/complex\n {4}"Look"/u);
    expect(all.text()).toMatch(/clear\n {4}"Look"/u);
  });
});

describe('a wardley map', () => {
  test('says where a part is after it was dragged', () => {
    const now = after(WARDLEY, move('Business', 90, 60));
    expect(now).toBe(WARDLEY.replace('[0.95, 0.63]', '[0.85, 0.73]'));
  });
  test('calls a part by its new name wherever it is named', () => {
    expect(after(WARDLEY, write('Kettle', 'Boiler'))).toBe(WARDLEY.replaceAll('Kettle', 'Boiler'));
  });
  test('gets new parts at their places', () => {
    expect(after(WARDLEY, put('ellipse', 'Cup'))).toMatch(/\ncomponent Cup \[[\d.]+, [\d.]+\]$/mu);
  });
});

describe('after any edits the text can be read, and says all that it can', () => {
  test.each(Object.entries(ALL))('%s', (_, text) => {
    moreEdits(text, undefined, false);
  });
});
