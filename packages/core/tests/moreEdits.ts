/** Edits by chance of the kinds of Mermaid that are read later, and whether the text then says what is on the page. */
import { expect } from 'bun:test';

import { array, assert, constantFrom, nat, property, tuple } from 'fast-check';

import { inserted, moved, removed, withText } from '../src/editor/edits';
import { newLine, newShape } from '../src/file/fresh';
import { diagramFromText } from '../src/index';
import { endAt, plain, richOf, type Line, type Shape } from '../src/model';
import { thingId } from './ids';
import { told, type Told } from './toldEditor';

// The readers of these kinds come with the first text that is asked for
diagramFromText('pie\n"a": 1');

const LABELS = [
  'Pay',
  'a "b" #1;',
  '二 三\nfour',
  'x: y}',
  '100%',
  '[z] (q)',
  'end',
  "it's, so",
  '%% d',
  'a -- b',
];
const FORMS = ['rectangle', 'ellipse', 'swimlane'];
/** What the drawing says of its text: all that has a name in it, once, and what each line there joins. */
function saidOn({ things }: Told): string[] {
  const seen = new Set<string>();
  const byId = new Map(things().map((one) => [one.id, plain(one.text)]));
  return things()
    .flatMap((one) => {
      const key = one.told?.key;
      if (one.kind === 'layer' || key === undefined || seen.has(key)) return [];
      seen.add(key);
      if (one.kind === 'shape') return [plain(one.text)];
      const [from, to] = [one.from.thing, one.to.thing].map((id) =>
        id === undefined ? '' : byId.get(id),
      );
      return [`${from ?? ''} > ${to ?? ''}: ${plain(one.text)}`];
    })
    .toSorted();
}

/** Nothing is left but the first word. */
const isEmpty = (text: string): boolean => !text.trim().includes('\n');

let made = 0;
type Pick = <T>(all: readonly T[]) => T | undefined;
function edited(
  { editor, things }: Told,
  kind: number,
  pick: Pick,
  isPart: (key: string) => boolean,
): void {
  const shapes = things().filter(
    (one): one is Shape =>
      one.kind === 'shape' && one.shape !== 'group' && !isPart(one.told?.key ?? ''),
  );
  const [one, other] = [pick(shapes), pick(shapes)];
  const line = pick(things().filter((thing): thing is Line => thing.kind === 'line'));
  const group = things().find((thing) => thing.told?.text !== undefined);
  const text = richOf(pick(LABELS) ?? '');
  const x = (pick([...Array.from({ length: 21 }).keys()]) ?? 0) * 25 - 250;
  if (one === undefined || other === undefined || group === undefined) return;
  const edits: (() => void)[] = [
    () => editor.edit((page) => withText(page, one.id, text)),
    () => editor.edit((page) => removed(page, [one.id])),
    () => editor.edit((page) => moved(page, [one.id], { x, y: x / 2 })),
    () => {
      const box = { x: x + 250, y: 150, width: 120, height: 40 };
      const next = { ...newShape(pick(FORMS) ?? '', group.id, box), text };
      editor.edit((page) => inserted(page, [next]));
    },
    () => {
      const box = { ...one.box, x: one.box.x + 30, y: one.box.y + 30 };
      const id = thingId(`copy${String((made += 1))}`);
      editor.edit((page) => inserted(page, [{ ...one, id, box }]));
    },
    () => {
      const next = { ...newLine(group.id, endAt(one.id), endAt(other.id), 'around'), text };
      editor.edit((page) => inserted(page, [next]));
    },
    () => editor.edit((page) => withText(page, line?.id ?? '', text)),
    () => editor.edit((page) => removed(page, line === undefined ? [] : [line.id])),
  ];
  edits[kind % edits.length]?.();
}

/**
 * `isPart` tells what is drawn beside a statement and has none of its own. That is not edited here. Where the drawing can
 * say more than the text (`isWhole` is false), the text has to stay one that can be read, and to say all that it can.
 */
export function moreEdits(
  text: string,
  isPart: (key: string) => boolean = () => false,
  isWhole = true,
  numRuns = 40,
): void {
  // oxlint-disable-next-line typescript/no-floating-promises -- it is no promise: the property has none in it
  assert(
    property(
      constantFrom(text),
      array(tuple(nat(7), array(nat(1000), { minLength: 8, maxLength: 8 })), { maxLength: 6 }),
      (start, steps) => {
        const page = told(start);
        steps.forEach(([kind, chances]) => {
          let turn = 0;
          const pick: Pick = (all) =>
            all[(chances[(turn += 1) % chances.length] ?? 0) % all.length];
          edited(page, kind, pick, isPart);
          const now = page.text();
          if (page.texts().length === 0 || (!isWhole && isEmpty(now))) return;
          const again = told(now);
          expect(again.text()).toBe(now);
          if (isWhole) expect(saidOn(again)).toEqual(saidOn(page));
        });
      },
    ),
    { numRuns },
  );
}
