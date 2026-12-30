/** Edits of sequence diagrams by chance. */
import { array, assert, constantFrom, nat, property, tuple } from 'fast-check';

import { inserted, patched, removed, withLine, withLook, withText } from '../src/editor/edits';
import { newLine, newShape } from '../src/file/fresh';
import { arrowOf } from '../src/looks';
import { endAt, NO_ARROW, richOf, type Line, type Shape } from '../src/model';
import { thingId, thingIds } from './ids';
import { told, type Told } from './toldEditor';

export const SEQUENCES = [
  'sequenceDiagram\n  %% who\n  participant A as Ann\n  actor B\n  A->>+B: Hello\n  %% she waits\n  Note right of B: thinks\n  B-->>-A: Hi\n  A->>A: smiles\n  A-)B: Bye',
  'sequenceDiagram\n  autonumber\n  box Aqua Front\n  participant W as Web\n  end\n  participant S@{ "type": "database" }\n  W->>S: ask\n  alt found\n    S-->>W: yes\n  else none\n    S--xW: no\n    Note over W,S: sad\n  end\n  loop daily\n    W->>S: again\n  end\n  link W: Site @ https://example.com',
  'sequenceDiagram\n  Shop->>Bank: pay\n  activate Bank\n  create participant Safe\n  Bank->>Safe: put\n  destroy Safe\n  Safe-->>Bank: done\n  par one\n    Bank->>Shop: a\n  and two\n    rect rgb(200, 220, 255)\n    Bank->>Shop: b\n    end\n  end\n  deactivate Bank\n  Shop<<->>Bank: talk',
];
const LABELS = [
  'Pay',
  'end',
  'a "b" #1;',
  '二 三\nfour',
  '',
  '<b>x</b> & y',
  '%% d',
  'x: y, z',
  'as B',
];
const HEADS = ['none', 'classic', 'block', 'open', 'cross'];

type Pick = <T>(all: readonly T[]) => T | undefined;
let made = 0;
function edited({ editor, things }: Told, kind: number, pick: Pick): void {
  const shapes = things().filter((one): one is Shape => one.kind === 'shape');
  const named = (...forms: string[]): Shape[] =>
    shapes.filter(({ shape }) => forms.includes(shape));
  const lines = things().filter((one): one is Line => one.kind === 'line');
  const lives = named('umlLifeline');
  const [life, other, line, frame] = [
    pick(lives),
    pick(lives),
    pick(lines),
    pick(named('umlFrame')),
  ];
  const note = pick(named('rectangle').filter(({ text }) => text.length > 0));
  const bar = pick(
    named('rectangle').filter(({ parent }) => lives.some(({ id }) => id === parent)),
  );
  const label = richOf(pick(LABELS) ?? '');
  const down = pick([0.2, 0.4, 0.6, 0.8]) ?? 0.5;
  const text = (id: string | undefined): void =>
    editor.edit((page) => withText(page, id ?? '', label));
  const remove = (id: string | undefined): void =>
    editor.edit((page) => removed(page, id === undefined ? [] : thingIds(id)));
  const move = (id: string | undefined, by: { x: number; y: number }): void =>
    editor.edit((page) =>
      patched(page, id === undefined ? [] : [id], (thing) =>
        thing.kind === 'shape'
          ? { ...thing, box: { ...thing.box, x: thing.box.x + by.x, y: thing.box.y + by.y } }
          : thing,
      ),
    );
  const edits: (() => void)[] = [
    () => text(life?.id),
    () => text(line?.id),
    () => text(note?.id),
    () => text(pick(named('text'))?.id),
    () => remove(life?.id),
    () => remove(line?.id),
    () => remove(note?.id),
    () => remove(bar?.id),
    () => remove(frame?.id),
    () => {
      if (life === undefined || other === undefined) return;
      const [a, b] = [endAt(life.id, { x: 0.5, y: down }), endAt(other.id, { x: 0.5, y: down })];
      const next = { ...newLine(editor.layer(), a, b, 'straight'), text: label };
      editor.edit((page) => inserted(page, [next]));
    },
    () => {
      if (line === undefined || other === undefined) return;
      editor.edit((page) =>
        withLine(page, [line.id], { to: endAt(other.id, { x: 0.5, y: down }) }),
      );
    },
    () => {
      const from = lives.find(({ id }) => id === line?.from.thing);
      if (line === undefined || from === undefined) return;
      editor.edit((page) =>
        withLine(page, [line.id], { from: endAt(from.id, { x: 0.5, y: down }) }),
      );
    },
    () => {
      const end = arrowOf(pick(HEADS) ?? 'none', NO_ARROW);
      editor.edit((page) => withLine(page, [line?.id ?? ''], { end }));
    },
    () =>
      editor.edit((page) => withLook(page, [line?.id ?? ''], { dash: pick([[], [3, 3]]) ?? [] })),
    () => {
      if (life === undefined) return;
      const right = Math.max(...lives.map(({ box }) => box.x + box.width)) + 40;
      const next = {
        ...newShape('umlLifeline', thingId(life.parent ?? ''), { ...life.box, x: right }),
        text: label,
      };
      editor.edit((page) =>
        inserted(page, [{ ...next, id: thingId(`new${String((made += 1))}`) }]),
      );
    },
    () => move(life?.id, { x: pick([-300, 300]) ?? 0, y: 0 }),
    () => move(note?.id, { x: 0, y: pick([-60, 60]) ?? 0 }),
    () => move(frame?.id, { x: 0, y: pick([-60, 60]) ?? 0 }),
    () => move(life?.id, { x: 0, y: 15 }),
    () => {
      if (life === undefined) return;
      const box = { x: life.box.width / 2 - 5, y: life.box.height * down, width: 10, height: 30 };
      editor.edit((page) => inserted(page, [newShape('rectangle', life.id, box)]));
    },
  ];
  edits[kind % edits.length]?.();
}
export function sequenceEdits(
  check: (all: { page: Told; text: string }) => void,
  numRuns = 60,
): void {
  // oxlint-disable-next-line typescript/no-floating-promises -- it is no promise: the property has none in it
  assert(
    property(
      constantFrom(...SEQUENCES),
      array(tuple(nat(19), array(nat(1000), { minLength: 8, maxLength: 8 })), { maxLength: 6 }),
      (text, steps) => {
        const page = told(text);
        steps.forEach(([kind, chances]) => {
          let turn = 0;
          const pick: Pick = (all) =>
            all[(chances[(turn += 1) % chances.length] ?? 0) % all.length];
          edited(page, kind, pick);
          check({ page, text: page.text() });
        });
      },
    ),
    { numRuns },
  );
}
