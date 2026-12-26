/** Edits of flowcharts by chance. */
import { array, assert, constantFrom, nat, property, tuple } from 'fast-check';

import { rehomed } from '../src/editor/containers';
import { inserted, patched, removed, withLine, withLook, withText } from '../src/editor/edits';
import { newLine, newShape } from '../src/file/fresh';
import { endAt, richOf, type Line, type Shape } from '../src/model';
import { told, type Told } from './toldEditor';

const TEXTS = [
  'graph TD\n  a --> b --> c\n  c -- x --> a & b\n  subgraph g [G]\n    b --> d\n    subgraph h\n      e\n    end\n  end\n  g --> a\n  linkStyle 1,2 stroke:red',
  'flowchart LR\n a[A] & b(B) ==> c{C} & d; subgraph My box\n c --- e[["E e"]]; end\n %% note\n class a,c hot\n classDef hot fill:#f00\n e1@--> f'.replace(
    '\n e1@--> f',
    '',
  ),
  'flowchart BT\n  a@{ shape: doc, label: "A" } -.->|t| b\n  a ~~~ c\n  b <--> c\n  subgraph one\n    x --> y\n  end\n  subgraph two\n    y --> z\n  end\n  one --> two\n  style a,b fill:#eee\n  style x stroke:#123',
];
const LABELS = [
  'Pay',
  'end',
  'a "b" #1;',
  '二 三\nfour',
  '',
  '<b>x</b> & y',
  '`c`',
  '%% d',
  String.raw`a\nb`,
  'x|y]',
];
const FORMS = ['rectangle', 'rhombus', 'ellipse', 'document', 'umlActor', 'parallelogram'];

type Pick = <T>(all: readonly T[]) => T | undefined;
function edited({ editor, commands, things }: Told, kind: number, pick: Pick): void {
  const shapes = things().filter(
    (one): one is Shape => one.kind === 'shape' && one.shape !== 'group',
  );
  const boxes = shapes.filter(({ container }) => container);
  const nodes = shapes.filter(({ container }) => !container);
  const lines = things().filter((one): one is Line => one.kind === 'line');
  const [node, other, box, line] = [pick(nodes), pick(shapes), pick(boxes), pick(lines)];
  const label = richOf(pick(LABELS) ?? '');
  const group = things().find((one) => one.told?.text !== undefined);
  if (node === undefined || other === undefined || group?.kind !== 'shape') return;
  const edits: (() => void)[] = [
    () => editor.edit((page) => withText(page, other.id, label)),
    () => editor.edit((page) => removed(page, [other.id])),
    () => editor.edit((page) => removed(page, line === undefined ? [] : [line.id])),
    () => editor.edit((page) => withText(page, line?.id ?? '', label)),
    () =>
      editor.edit((page) =>
        withLine(page, line === undefined ? [] : [line.id], { to: endAt(node.id) }),
      ),
    () => {
      const next = newLine(editor.layer(), endAt(node.id), endAt(other.id), 'around');
      editor.edit((page) => inserted(page, [{ ...next, text: label }]));
    },
    () => {
      editor.select([node.id]);
      commands.continue('e');
    },
    () => editor.edit((page) => rehomed(page, [node.id], box?.id)),
    () =>
      editor.edit((page) =>
        patched(page, [node.id], (thing) =>
          thing.kind === 'shape' ? { ...thing, shape: pick(FORMS) ?? '' } : thing,
        ),
      ),
    () => editor.edit((page) => withLook(page, [node.id, line?.id ?? ''], { stroke: '#00f' })),
    () => {
      const lane = newShape('swimlane', editor.layer(), { ...group.box, width: 200, height: 100 });
      const inner = newShape('rectangle', lane.id, { x: 20, y: 40, width: 80, height: 40 });
      editor.edit((page) => inserted(page, [{ ...lane, text: label }, inner]));
    },
    () => {
      editor.select([group.id]);
      commands.retell(
        `${commands.told()?.told?.text ?? ''}\n  ${pick(['q --> r', '%% more', 'q[Q]']) ?? ''}`,
      );
    },
  ];
  edits[kind % edits.length]?.();
}
export function randomEdits(
  check: (all: { page: Told; text: string }) => void,
  numRuns = 150,
): void {
  // oxlint-disable-next-line typescript/no-floating-promises -- it is no promise: the property has none in it
  assert(
    property(
      constantFrom(...TEXTS),
      array(tuple(nat(11), array(nat(1000), { minLength: 8, maxLength: 8 })), { maxLength: 8 }),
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
