/** Who does what: use cases, swimlanes, the flow of an agent, and the newer way to write C4. */
import { describe, expect, test } from 'bun:test';

import { inserted, moved, removed, withText } from '../src/editor/edits';
import { newLine, newShape } from '../src/file/fresh';
import { diagramFromText, readDiagram, writeDiagram } from '../src/index';
import { endAt, plain, richOf, type Shape } from '../src/model';
import { thingId } from './ids';
import { moreEdits } from './moreEdits';
import { told, type Told } from './toldEditor';

const USE_CASE = `usecase
direction LR
actor Customer("The customer")
actor Admin, Clerk
systemBoundary shop["Order system"]
  Checkout("Place order") <<Core>>
  "Reset password"
end
%% who does what
Customer --> Checkout
Customer -- "asks" --> Help
Checkout ..> : include Pay
Admin --|> Clerk
note for Checkout "only with a cart"
json Data@{ "a": { "b": 1 }, "c": [1, 2] }
Pay --> Data
classDef hot fill:#f96
class Checkout,Pay hot`;
const SWIMLANE = `swimlane LR
  subgraph sales [Sales team]
    lead[Qualify lead]
    quote[Prepare quote]
  end
  subgraph Finance
    review{Review?}
  end
  lead --> quote -->|now| review
  review -.-> lead`;
const AGENTS = `agentflow TB
  connector llm["LLM API"]
  llm@{ protocol: "http" }
  global
    corpus["Shared corpus"]@{ shape: refdoc }
  end
  flow team["Coffee Team"]
    city["city"]@{ shape: input, value: "Stockholm" }
    flow researcher
      research["research_location"]@{ shape: tool, returns: "Report" }
      city --> research -- done --> write[Write it]
      write -.- corpus
    end
  end`;
const C4 = `c4-beta container
  title Payments
  person buyer "Buyer" "Buys things."
  softwareSystem pay "Payments" {
    container api "API" "Serves orders." "Kotlin" :::team
    container db "Orders" "" "PostgreSQL" :::store
  }
  softwareSystem bank "Bank"
  buyer --> api : "Uses" "HTTPS"
  api --> db
  api <-- bank : "Tells"
  style store shape:cylinder, fill:#1f2937`;
const ALL = { USE_CASE, SWIMLANE, AGENTS, C4 };
diagramFromText(USE_CASE);

const after = (text: string, change: (all: Told) => void): string => {
  const all = told(text);
  change(all);
  return all.text();
};
/** By how its words begin. */
const named = (all: Told, start: string): Shape => {
  const found = all
    .things()
    .find((one) => one.kind === 'shape' && plain(one.text).startsWith(start));
  if (found?.kind !== 'shape') throw new Error(`no shape ${start}`);
  return found;
};
const write = (from: string, to: string) => (all: Told) => {
  all.editor.edit((page) => withText(page, named(all, from).id, richOf(to)));
};
const remove = (name: string) => (all: Told) => {
  all.editor.edit((page) => removed(page, [named(all, name).id]));
};
const move = (name: string, x: number, y: number) => (all: Told) => {
  all.editor.edit((page) => moved(page, [named(all, name).id], { x, y }));
};
const groupIn = (all: Told): Shape => {
  const found = all.things().find((one) => one.told?.text !== undefined);
  if (found?.kind !== 'shape') throw new Error('no text');
  return found;
};
const join = (from: string, to: string, label: string) => (all: Told) => {
  const ends = [endAt(named(all, from).id), endAt(named(all, to).id)] as const;
  const line = newLine(groupIn(all).id, ...ends, 'around');
  all.editor.edit((page) => inserted(page, [{ ...line, text: richOf(label) }]));
};
const put = (form: string, label: string) => (all: Told) => {
  const box = { x: 1500, y: 900, width: 100, height: 60 };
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
    ['usecase', 'usecase\n  a -->'],
    ['agentflow', 'agentflow\n  a ==> b'],
    ['c4-beta', 'c4-beta\n  api "API"'],
  ])('%s says which line it cannot read', (_, text) => {
    expect(() => diagramFromText(text)).toThrow('2');
  });
});

describe('a use case diagram', () => {
  test('gets new words, also for one that only a list or a line names', () => {
    expect(after(USE_CASE, write('The customer', 'Anyone'))).toBe(
      USE_CASE.replace('The customer', 'Anyone'),
    );
    expect(after(USE_CASE, write('Admin', 'The boss'))).toBe(
      USE_CASE.replace('actor Admin, Clerk', 'actor Admin("The boss")\nactor Clerk'),
    );
    expect(after(USE_CASE, write('Help', 'Get help'))).toBe(
      USE_CASE.replace('Customer -- "asks"', 'Help("Get help")\nCustomer -- "asks"'),
    );
  });
  test('gets new ones, lines and frames', () => {
    expect(after(USE_CASE, put('person', 'Guest'))).toBe(`${USE_CASE}\nactor Guest`);
    expect(after(USE_CASE, put('swimlane', 'Bank'))).toBe(`${USE_CASE}\nsystemBoundary Bank\nend`);
    expect(after(USE_CASE, join('Clerk', 'Reset', 'often'))).toBe(
      `${USE_CASE}\nClerk -- "often" --> Reset_password`,
    );
    // No line can go to a boundary
    expect(after(USE_CASE, join('Clerk', 'Order system', ''))).toBe(USE_CASE);
  });
  test('loses the lines and the notes of what is taken away', () => {
    const now = after(USE_CASE, remove('«Core»'));
    expect(now).not.toContain('Checkout');
    expect(now).toContain('%% who does what\nCustomer -- "asks" --> Help');
    expect(now).toContain('class Pay hot');
  });
  test('says it when an actor moves into the system', () => {
    const all = told(USE_CASE);
    const [actor, frame] = [named(all, 'The customer'), named(all, 'Order system')];
    move('The customer', frame.box.x - actor.box.x + 10, frame.box.y - actor.box.y + 50)(all);
    expect(all.text()).toMatch(/\]\n(?: {2}.*\n)* {2}actor Customer\("The customer"\)\n/u);
  });
});

describe('swimlanes', () => {
  test('lie below each other in a diagram that goes to the right', () => {
    const all = told(SWIMLANE);
    const [sales, finance] = [named(all, 'Sales team'), named(all, 'Finance')];
    expect(finance.box.y).toBeGreaterThanOrEqual(sales.box.y + sales.box.height);
    expect(finance.box.width).toBe(sales.box.width);
  });
  test('get new words', () => {
    expect(after(SWIMLANE, write('Prepare', 'Offer'))).toBe(
      SWIMLANE.replace('Prepare quote', 'Offer'),
    );
  });
});

describe('the flow of an agent', () => {
  test('gets new words, steps and lines', () => {
    expect(after(AGENTS, write('city', 'Town'))).toContain('city["Town"]@{ shape: input, value:');
    expect(after(AGENTS, join('LLM', 'Write', ''))).toBe(`${AGENTS}\n  llm --> write`);
    expect(after(AGENTS, put('swimlane', 'Night'))).toContain('\n  flow Night');
  });
});

describe('the newer C4', () => {
  test('changes only the words of a box that are others now', () => {
    const box = 'Orders\n[Container: MariaDB]\nAll of them.';
    expect(after(C4, write('Orders', box))).toBe(
      C4.replace('"" "PostgreSQL"', '"All of them." "MariaDB"'),
    );
    expect(after(C4, write('Payments', 'Money [Software System]'))).toBe(
      C4.replace('pay "Payments"', 'pay "Money"'),
    );
  });
  test('gets new boxes and lines', () => {
    expect(after(C4, put('person', 'Clerk'))).toBe(`${C4}\n  person Clerk "Clerk"`);
    expect(after(C4, put('swimlane', 'Others'))).toBe(`${C4}\n  group Others "Others" {\n  }`);
    expect(after(C4, join('Buyer', 'Bank', 'Pays\n[Card]'))).toBe(
      `${C4}\n  buyer --> bank : "Pays" "Card"`,
    );
  });
  test('leaves the lines outside of a frame when a box moves into it', () => {
    const all = told(C4);
    const [box, frame] = [named(all, 'Bank'), named(all, 'Payments')];
    const by = { x: frame.box.x - box.box.x + 20, y: frame.box.y - box.box.y + 60 };
    move('Bank', by.x, by.y)(all);
    expect(all.text()).toMatch(/ {4}softwareSystem bank "Bank"\n(?: {4}.*\n)* {2}\}\n {2}buyer/u);
  });
});

test.each([
  ['usecase', USE_CASE, false],
  ['swimlane', SWIMLANE, false],
  ['agentflow', AGENTS, false],
  ['c4-beta', C4, false],
] as const)('edits by chance of %s keep a text that can be read', (_, text, isWhole) => {
  moreEdits(text, (key) => key.startsWith('Data/'), isWhole, 30);
});
