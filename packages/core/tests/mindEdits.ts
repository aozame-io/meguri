/** Mind maps as texts, and edits of their drawings by chance. */
import { array, assert, constantFrom, nat, property, tuple } from 'fast-check';

import { inserted, removed, withLine, withText } from '../src/editor/edits';
import { newLine, newShape } from '../src/file/fresh';
import { endAt, plain, richOf, type Shape } from '../src/model';
import { thingId } from './ids';
import { told, type Told } from './toldEditor';

export const MINDS = [
  'mindmap\n  root((Mind map))\n    %% first\n    Origins\n      Long history\n      ::icon(fa fa-book)\n      Popularisation\n    b[Square]\n      :::urgent large\n      c(Round)\n    d))Bang((\n      e)Cloud(\n    f{{Hex}}',
  'mindmap\nR\n  A\n    x\n  B\n    x\n    A',
  'mindmap\n\tid["`**bold** (x)`"]\n\t\ttwo words\n\t\t\t1. one\n\t\t["a [b] #quot;c#quot;"]',
  'mindmap\n  R\n      A\n        A1\n    B\n     C\n   D',
  '---\ntitle: x\n---\nmindmap\n  only',
];
const LABELS = [
  'Origins',
  'new',
  'two words',
  '1 (one)',
  'a\nb',
  '"q" #1',
  '',
  '- x',
  'mindmap',
  '日本語',
  'end;',
];

export const ideasOn = ({ things }: Told): Shape[] =>
  things().filter((one): one is Shape => one.kind === 'shape' && one.shape !== 'group');

export function mindEdits(check: (all: { page: Told; text: string }) => void, numRuns = 60): void {
  const step = tuple(nat(5), array(nat(97), { minLength: 3, maxLength: 3 }));
  const steps = array(step, { minLength: 1, maxLength: 7 });
  // oxlint-disable-next-line typescript/no-floating-promises -- it is no promise: the property has none in it
  assert(
    property(constantFrom(...MINDS), steps, (start, all): void => {
      const page = told(start);
      const { editor } = page;
      all.forEach(([kind, [a = 0, b = 0, c = 0]]) => {
        const ideas = ideasOn(page);
        const [idea, other] = [ideas[a % ideas.length], ideas[b % ideas.length]];
        const line = page.lines()[c % Math.max(1, page.lines().length)];
        const label = LABELS[c % LABELS.length] ?? '';
        if (idea === undefined || other === undefined) return;
        const edits = [
          () => editor.edit((now) => withText(now, idea.id, richOf(label))),
          () => {
            const box = { x: idea.box.x + 150, y: idea.box.y + 10, width: 90, height: 40 };
            const form = ['rectangle', 'cloud', 'hexagon', 'rhombus'][c % 4] ?? '';
            const made = {
              ...newShape(form, thingId(idea.parent ?? ''), box),
              text: richOf(label),
            };
            const way = newLine(
              thingId(idea.parent ?? ''),
              endAt(idea.id),
              endAt(made.id),
              'around',
            );
            editor.edit((now) => inserted(now, [made, way]));
          },
          () => editor.edit((now) => (ideas.length < 3 ? now : removed(now, [idea.id]))),
          () => editor.edit((now) => withLine(now, [line?.id ?? ''], { from: endAt(idea.id) })),
          () => editor.edit((now) => withLine(now, [line?.id ?? ''], { to: endAt(idea.id) })),
          () => {
            const way = newLine(
              thingId(idea.parent ?? ''),
              endAt(idea.id),
              endAt(other.id),
              'around',
            );
            editor.edit((now) => inserted(now, [way]));
          },
        ];
        edits[kind]?.();
        check({ page, text: page.text() });
      });
    }),
    { numRuns },
  );
}
/** Labels as a text can have them: with one space at a time. */
export const saidBy = (shape: Shape): string => plain(shape.text).trim();
