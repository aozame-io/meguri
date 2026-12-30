/** Edits of C4 diagrams by chance. */
import { array, assert, constantFrom, nat, property, tuple } from 'fast-check';

import { rehomed } from '../src/editor/containers';
import { inserted, patched, removed, withLine, withLook, withText } from '../src/editor/edits';
import { newLine, newShape } from '../src/file/fresh';
import { arrowOf } from '../src/looks';
import { endAt, richOf, type Line, type Shape } from '../src/model';
import { told, type Told } from './toldEditor';

const TEXTS = [
  'C4Context\n  title Bank\n  Person(user, "Customer", "Buys things, and pays for them with a card of the bank")\n  Enterprise_Boundary(b0, "Bank") {\n    System(app, "Banking", $tags="v1")\n    System_Ext(mail, "E-mail", "Sends \'it\'")\n    %% inner\n    Boundary(b1, "Core", "group") {\n      SystemDb_Ext(db, "Core", "Keeps all", "icon", "old")\n    }\n  }\n  Rel(user, app, "Uses")\n  BiRel(app, db, "Reads", "JDBC")\n  Rel_Back(user, mail, "Sends to", "SMTP")\n  UpdateElementStyle(user, $bgColor="red")\n  UpdateRelStyle(user, app, $textColor="blue", $offsetX="5")\n  UpdateLayoutConfig("2", "1")',
  'C4Dynamic\n  Container(a, "App", "React, TypeScript", "All of\n it")\n  Container_Boundary(api, "API")\n  {\n    Component(c, "Sign in", "Spring")\n    ComponentQueue(q, Queue, , "Waits")\n    Rel_D(c, q, "Puts")\n  } %% end\n  RelIndex(4, a, c, "Submits", "JSON/HTTPS")\n  Rel(a, c, "Asks again")\n  Rel(a, api, "")',
  'C4Deployment\n  Deployment_Node(phone, "Phone", "iOS", "In a pocket") {\n    Node(os, "System") {\n      Container(app, "App")\n    }\n    Container(log, "Log", $descr="Named", $techn="Go")\n  }\n  Deployment_Node(far, "Far", "x") {\n    ContainerDb(db, "Data", "SQL", "#35;1 &amp; more")\n  }\n  Rel(app, db, "Asks", $techn="SQL")\n  Rel(log, db, "Writes")',
];
const LABELS = [
  'Pay',
  'Shop\n[Container: Go]\nsells "all" of it',
  'Mail\n[Person]',
  'a "b" #1; (c), {d}',
  '二 三\nfour',
  '',
  'Uses\n[HTTPS]',
  '<b>x</b> & y',
  'Box [Container]',
  '%% d $e="f"',
  'One long text that has to go on in the next line, and then in one more\nShort\nEnd',
];
const FORMS = ['rectangle', 'cylinder', 'ellipse', 'dataStorage', 'umlActor', 'roundedRectangle'];

type Pick = <T>(all: readonly T[]) => T | undefined;
function edited({ editor, commands, things }: Told, kind: number, pick: Pick): void {
  const shapes = things().filter(
    // A line cannot go to the title: title.test.ts has the edits for it
    (one): one is Shape =>
      one.kind === 'shape' && one.shape !== 'group' && one.told?.key !== '---title',
  );
  const boxes = shapes.filter(({ container }) => container);
  const nodes = shapes.filter(({ container }) => !container);
  const lines = things().filter((one): one is Line => one.kind === 'line');
  const [node, other, box, inner, line] = [
    pick(nodes),
    pick(shapes),
    pick(boxes),
    pick(boxes),
    pick(lines),
  ];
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
    () => {
      if (inner?.id !== box?.id)
        editor.edit((page) => rehomed(page, inner === undefined ? [] : [inner.id], box?.id));
    },
    () =>
      editor.edit((page) =>
        patched(page, [node.id], (thing) =>
          thing.kind === 'shape' ? { ...thing, shape: pick(FORMS) ?? '' } : thing,
        ),
      ),
    () =>
      editor.edit((page) =>
        withLook(page, [node.id, line?.id ?? ''], { stroke: '#00f', fill: '#ffeedd' }),
      ),
    () => {
      const lane = newShape('container', editor.layer(), { ...group.box, width: 200, height: 100 });
      const own = newShape(pick(FORMS) ?? '', lane.id, { x: 20, y: 40, width: 80, height: 40 });
      editor.edit((page) => inserted(page, [{ ...lane, container: true, text: label }, own]));
    },
    () =>
      editor.edit((page) =>
        patched(page, [line?.id ?? ''], (thing) =>
          thing.kind === 'line'
            ? {
                ...thing,
                start: arrowOf(pick(['none', 'classic', 'open']) ?? '', thing.start),
                end: arrowOf('none', thing.end),
              }
            : thing,
        ),
      ),
    () => {
      editor.select([group.id]);
      commands.retell(
        `${commands.told()?.told?.text ?? ''}\n  ${pick(['System(q, "Q")', '%% more', 'Person(p1, "P")']) ?? ''}`,
      );
    },
  ];
  edits[kind % edits.length]?.();
}
export function randomEdits(
  check: (all: { page: Told; text: string; before: string; kind: number }) => void,
  numRuns = 150,
): void {
  // oxlint-disable-next-line typescript/no-floating-promises -- it is no promise: the property has none in it
  assert(
    property(
      constantFrom(...TEXTS),
      array(tuple(nat(13), array(nat(1000), { minLength: 8, maxLength: 8 })), { maxLength: 8 }),
      (text, steps) => {
        const page = told(text);
        steps.forEach(([kind, chances]) => {
          let turn = 0;
          const pick: Pick = (all) =>
            all[(chances[(turn += 1) % chances.length] ?? 0) % all.length];
          const before = page.text();
          edited(page, kind, pick);
          check({ page, text: page.text(), before, kind });
        });
      },
    ),
    { numRuns },
  );
}
