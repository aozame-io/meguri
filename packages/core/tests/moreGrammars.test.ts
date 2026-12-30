/** Rules, events, calls and data: event modeling, railroad diagrams, ZenUML, JSON and YAML. */
import { describe, expect, test } from 'bun:test';

import { moved, removed, withText } from '../src/editor/edits';
import { diagramFromText, readDiagram, writeDiagram } from '../src/index';
import { isOnlyShown, isScribed } from '../src/internal';
import { plain, richOf, type Shape } from '../src/model';
import { moreEdits } from './moreEdits';
import { told, type Told } from './toldEditor';

const EVENTS = `eventmodeling

tf 01 ui CartUI
tf 02 cmd AddItem [[AddItem01]]
tf 03 evt Cart.ItemAdded { description: string }
%% comment
rf 04 event External.InventoryChanged
timeframe 05 processor InventoryProcessor
tf 06 rmo CartItems ->> 03 ->> 04

data AddItem01 {
  description: 'john'
}`;
const EBNF = `railroad-ebnf
title "Numbers"
number = sign? digit+ [ "." { digit } ] ;
sign = "+" | "-" ; (* two *)
digit = "0" | ? a digit ? | letter - "x" ;`;
const ABNF = `railroad-abnf
phone = [ "+" code ] 1*( DIGIT / "-" ) ; about it
  2*4%x30-39 ;
code = *1"a" 3DIGIT ;`;
const PEG = `railroad-peg
Name <- !Word Letter (Letter / "_")* . ; # one
Word <- "if" / 'else' ;`;
const RAILROAD = `railroad
thing = sequence(optional(terminal("a")), choice(nonterminal("x"), zeroOrMore(special("any")))) ;`;
const ZENUML = `zenuml
  title Orders
  @Starter(User)
  group Back #e0f0ff { @Database Db as "The DB"  Api }
  // first of all
  Api.get("a)") {
    r = Db.find(x)
    == part ==
    User->Api.more()
    if (r == null) { return null } else if (x) { save() } else { Api->Db: Later
    }
    while(true) { new Copy(r) }
    try { fail() } catch { Api->User: Sorry
    } finally { done() }
  }`;
const JSON_TEXT = `json
{ "a": [1, null, { "b": "x" }], "c": true }
style a[2] fill:#cfc`;
const YAML = `yaml
direction TB
style a.b[0] fill:#fcc
---
a: &x
  b: [{ c: 1, d: "x, y" }, two words]
text: |
  one
    two
folded: >
  three
  four
list:
- 1
- { e: , f: [] }`;
const EDITED = { EVENTS, EBNF, ABNF, PEG, RAILROAD };
const SHOWN = { ZENUML, JSON_TEXT, YAML, INFO: 'info' };
const ALL = { ...EDITED, ...SHOWN };
diagramFromText(EVENTS);

const named = (all: Told, start: string): Shape => {
  const found = all
    .things()
    .find((one) => one.kind === 'shape' && plain(one.text).startsWith(start));
  if (found?.kind !== 'shape') throw new Error(`no shape ${start}`);
  return found;
};
const after = (text: string, change: (all: Told) => void): string => {
  const all = told(text);
  change(all);
  return all.text();
};
const write = (from: string, to: string) => (all: Told) => {
  all.editor.edit((page) => withText(page, named(all, from).id, richOf(to)));
};
const wordsOf = (text: string): string[] =>
  (diagramFromText(text).pages[0]?.things ?? []).flatMap((one) =>
    one.kind === 'layer' || plain(one.text) === '' ? [] : [plain(one.text)],
  );

/** Those words that are not in the drawing. */
const lacking = (text: string, words: readonly string[]): string[] => {
  const all = new Set(wordsOf(text));
  return words.filter((word) => !all.has(word));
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
    ['eventmodeling', 'eventmodeling\ntf 01'],
    ['railroad-ebnf', 'railroad-ebnf\na = ( b ;'],
    ['railroad-peg', 'railroad-peg\na <- / ;'],
    ['zenuml', 'zenuml\nA.b( {'],
    ['yaml', 'yaml\na: 1\n]'],
  ])('%s says which line it cannot read', (_, text) => {
    expect(() => diagramFromText(text)).toThrow(/line [23] /u);
  });
  test('a list of plain words is none of them', () => {
    expect(() => diagramFromText('json\nyaml\ncsv')).toThrow('none of the diagrams');
    expect(() => diagramFromText('info\nwarn')).toThrow('none of the diagrams');
  });
});

describe('those that are only shown', () => {
  test.each(Object.values(SHOWN))('keep the text when the drawing changes: %s', (text) => {
    const now = after(text, (all) => {
      const shapes = all.things().filter((one) => one.kind === 'shape');
      const last = shapes.at(-1);
      if (last !== undefined) all.editor.edit((page) => removed(page, [last.id]));
    });
    expect(now).toBe(text);
    expect([isScribed(text), isOnlyShown(text)]).toEqual([true, true]);
  });
  test.each(Object.values(EDITED))('are not those with names to write on', (text) => {
    expect(isOnlyShown(text)).toBe(false);
  });
});

describe('event modeling', () => {
  test('gets new names', () => {
    expect(after(EVENTS, write('CartUI', 'Basket'))).toBe(EVENTS.replace('CartUI', 'Basket'));
  });
  test('loses what is taken away, and what points at it', () => {
    const now = after(EVENTS, (all) => {
      all.editor.edit((page) => removed(page, [named(all, 'InventoryChanged').id]));
    });
    expect(now).not.toContain('InventoryChanged');
    expect(now).toContain('CartItems ->> 03');
    expect(now).not.toContain('04');
  });
  test('says the order of what stands beside each other', () => {
    const now = after(EVENTS, (all) => {
      const [first, second] = [named(all, 'CartUI'), named(all, 'AddItem')];
      const by = { x: second.box.x - first.box.x + 20, y: 0 };
      all.editor.edit((page) => moved(page, [first.id], by));
    });
    expect(now.indexOf('CartUI')).toBeGreaterThan(now.indexOf('AddItem'));
  });
});

test('a railroad diagram gets new words', () => {
  expect(after(EBNF, write('number', 'amount'))).toBe(EBNF.replace('number =', 'amount ='));
  // Only the place that is written on
  expect(after(EBNF, write('sign', 'mark'))).toBe(EBNF.replace('sign?', 'mark?'));
  expect(after(PEG, write('else', 'when'))).toBe(PEG.replace("'else'", '"when"'));
});

describe('data', () => {
  test('is shown as it is written', () => {
    expect(lacking(JSON_TEXT, ['c: true', 'null', 'b: x'])).toEqual([]);
  });
  test('of YAML may stand in one line, and texts in more than one', () => {
    expect(
      lacking(YAML, [
        'c: 1',
        'd: x, y',
        'two words',
        'text: one\n  two',
        'folded: three four',
        'e: null',
      ]),
    ).toEqual([]);
  });
});

test('ZenUML shows what each part does', () => {
  // A name is read to its end
  expect(wordsOf(ZENUML)).not.toContain('Ap');
  expect(
    lacking(ZENUML, ['Orders', 'The DB', 'get("a)")', 'first of all', 'loop', 'try', 'Sorry']),
  ).toEqual([]);
});

test.each(Object.entries(EDITED))(
  'edits by chance of %s keep a text that can be read',
  (_, text) => {
    moreEdits(text, () => false, false, 30);
  },
);
