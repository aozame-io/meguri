/** Edits by chance of the kinds of Mermaid text that have one statement in each line. */
import { array, assert, constantFrom, nat, property, tuple } from 'fast-check';

import { rehomed } from '../src/editor/containers';
import { inserted, patched, removed, withLine, withLook, withText } from '../src/editor/edits';
import { newLine } from '../src/file/fresh';
import { arrowOf } from '../src/looks';
import { endAt, NO_ARROW, richOf, type Line, type Shape } from '../src/model';
import { thingId } from './ids';
import { told, type Told } from './toldEditor';

export const ENTITIES = [
  'erDiagram\n  %% shop\n  CUSTOMER ||--o{ ORDER : places\n  ORDER ||..|{ "LINE ITEM" : "has many"\n  CUSTOMER {\n    string name PK "the name"\n    int age\n    %% more\n  }\n  ORDER {\n    int id PK, FK\n  }\n  a["An A"]\n  style ORDER fill:#fee',
  'erDiagram\n  direction LR\n  subgraph shop [The shop]\n    A }o--o| B : x\n    B {\n      int b\n    }\n    end\n  A one or more to only one C : y\n  D {}\n  classDef hot fill:#f00\n  class A,C hot',
];
export const CLASSES = [
  'classDiagram\n  %% animals\n  Animal <|-- Duck : is\n  Animal "1" *-- "many" Leg\n  class Animal {\n    <<interface>>\n    +int age\n    #name\n    +run(to) bool\n  }\n  Duck : +List~int~ eggs\n  Duck : +quack()\n  note for Duck "It can fly"\n  note "All of them"\n  style Duck fill:#fee',
  'classDiagram-v2\n  direction RL\n  namespace Zoo {\n    class Lion["The lion"]\n    class Cage~T~ {\n      T inside\n    }\n  }\n  Lion ..> Cage : lives in\n  class Bird:::hot { +int a; +fly() }\n  <<abstract>> Lion\n  Bird -- Lion\n  classDef hot fill:#f00\n  click Bird href "https://example.com"',
];
export const STATES = [
  'stateDiagram-v2\n  %% the start\n  [*] --> Still\n  Still --> Moving : go\n  Moving --> Still\n  Moving --> [*]\n  state "All is well" as Good\n  Good : It is well\n  note right of Still : Quiet\n  note left of Moving\n    Fast\n    and loud\n  end note\n  classDef hot fill:#f00\n  class Moving hot',
  'stateDiagram\n  direction LR\n  state Work {\n    [*] --> A\n    A --> B : b %% why\n    --\n    [*] --> C\n    C --> [*]\n  }\n  state pick <<choice>>\n  state split <<fork>>\n  Work --> pick\n  pick --> split : yes\n  [*] --> Work\n  split --> D:::hot',
];
const LABELS = [
  'Pay',
  'end',
  'a "b" #1;',
  '二 三\nfour',
  '',
  '<b>x</b> & y',
  '%% d',
  'x: y}',
  '«kind»\nNamed',
  '#total(List<int> all): int',
  'FK, UK  who: text  (why)',
];
const HEADS = ['none', 'ERmandOne', 'ERzeroToMany', 'blockHollow', 'diamond', 'classic'];
const FORMS = ['roundedRectangle', 'rhombus', 'rectangle', 'swimlane'];

let made = 0;
type Pick = <T>(all: readonly T[]) => T | undefined;
function edited({ editor, commands, things }: Told, kind: number, pick: Pick): void {
  const shapes = things().filter(
    (one): one is Shape => one.kind === 'shape' && one.shape !== 'group' && one.shape !== 'line',
  );
  const rows = shapes.filter(({ shape, placed }) => shape === 'text' && placed === undefined);
  const nodes = shapes.filter(({ shape }) => shape !== 'text');
  const lines = things().filter((one): one is Line => one.kind === 'line');
  const [node, other, row, line] = [pick(nodes), pick(nodes), pick(rows), pick(lines)];
  const label = richOf(pick(LABELS) ?? '');
  const box = pick(nodes.filter(({ container }) => container));
  if (node === undefined || other === undefined) return;
  const edits: (() => void)[] = [
    () => editor.edit((page) => withText(page, node.id, label)),
    () => editor.edit((page) => removed(page, [node.id])),
    () => editor.edit((page) => removed(page, line === undefined ? [] : [line.id])),
    () => editor.edit((page) => withText(page, line?.id ?? '', label)),
    () =>
      editor.edit((page) =>
        withLine(page, line === undefined ? [] : [line.id], { to: endAt(other.id) }),
      ),
    () => {
      const next = newLine(editor.layer(), endAt(node.id), endAt(other.id), 'around');
      editor.edit((page) => inserted(page, [{ ...next, text: label }]));
    },
    () => editor.edit((page) => withText(page, row?.id ?? '', label)),
    () => editor.edit((page) => removed(page, row === undefined ? [] : [row.id])),
    () => {
      if (row === undefined) return;
      const next = {
        ...row,
        id: thingId(`new${String((made += 1))}`),
        told: undefined,
        text: label,
      };
      editor.edit((page) => inserted(page, [{ ...next, box: { ...row.box, y: row.box.y + 1 } }]));
    },
    () =>
      editor.edit((page) =>
        withLine(page, line === undefined ? [] : [line.id], {
          end: arrowOf(pick(HEADS) ?? 'none', NO_ARROW),
        }),
      ),
    () => editor.edit((page) => withLook(page, [node.id, line?.id ?? ''], { stroke: '#00f' })),
    () => editor.edit((page) => withLook(page, [line?.id ?? ''], { dash: [3, 3] })),
    () => editor.edit((page) => rehomed(page, [node.id], box?.id)),
    () =>
      editor.edit((page) =>
        patched(page, [node.id], (thing) =>
          thing.kind === 'shape' && !thing.container
            ? { ...thing, shape: pick(FORMS) ?? '' }
            : thing,
        ),
      ),
    () => {
      editor.select([node.id]);
      commands.continue('e');
    },
  ];
  edits[kind % edits.length]?.();
}
export function tableEdits(
  texts: readonly string[],
  check: (all: { page: Told; text: string }) => void,
  numRuns = 60,
): void {
  // oxlint-disable-next-line typescript/no-floating-promises -- it is no promise: the property has none in it
  assert(
    property(
      constantFrom(...texts),
      array(tuple(nat(14), array(nat(1000), { minLength: 8, maxLength: 8 })), { maxLength: 8 }),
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
