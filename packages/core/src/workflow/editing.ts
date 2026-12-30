/** Steps in the editor: those that are put on the page, the one after another, and what the app says of one. */
import { NO_THING } from '../brands';
import { soundSpan } from '../columns';
import type { Measure } from '../draw/text';
import type { AddingOptions } from '../editor/adding';
import type { Editor } from '../editor/editor';
import { patched } from '../editor/edits';
import type { Stamp } from '../editor/softening';
import { behindInStack } from '../editor/stacks';
import { isDataName } from '../file/about';
import { DiagramError } from '../file/error';
import { formIn, withFormColumns } from '../form/paper';
import { richOf, type Page, type Shape } from '../model';
import { kindsAfter } from './joining';
import { newStep, roomFor } from './made';
import {
  dataOf,
  stepOf,
  withData,
  workflowIn,
  type StepKind,
  type WorkflowLine,
  type WorkflowProblem,
  type WorkflowRules,
  type WorkflowStep,
} from './workflow';

/** What becomes of a step or a line: another text, and other data. Data that is not named stays, and `undefined` takes it away. */
export type StepChange = {
  readonly text?: string | undefined;
  readonly data?: Readonly<Record<string, string | undefined>> | undefined;
  /** In a form: over how many of its columns it goes from now on. */
  readonly span?: number | undefined;
};

/** What a kind of step puts on the page. */
export const stepStamp = (kind: StepKind, measure: Measure): Shape[] => [
  newStep(kind, NO_THING, roomFor(kind, kind.title, measure)),
];

/** After one of these comes something to do, and hardly ever another one of them. */
const BEFORE_WORK: ReadonlySet<string | undefined> = new Set(['rhombus', 'terminator']);
const isWork = ({ shape }: StepKind): boolean => !BEFORE_WORK.has(shape);
/**
 * What comes after a step with a press on the arrow beside it: the same, or after a question or a start something to do, as far
 * as the app lets them be joined. Nothing where none may come.
 */
export function stepAfter(rules: WorkflowRules, page: Page, id: string, measure: Measure) {
  const from = workflowIn(page).steps.find((step) => step.id === id);
  if (from === undefined) return undefined;
  const own = rules.steps.find(({ name }) => name === from.kind);
  const kinds = kindsAfter(rules, from, measure);
  const work = kinds.find(isWork);
  const same = kinds.find((kind) => kind === own);
  const next = own !== undefined && isWork(own) ? (same ?? work) : (work ?? same);
  return next ?? kinds[0];
}

/** The lines behind the drawing, which what is moved keeps to while they are seen. */
export type GridLook = {
  readonly shown: boolean;
  /** From one line to the next. */
  readonly size: number;
};
const MOST_GRID = 200;

type AddingStep = Pick<AddingOptions, 'put' | 'withNew' | 'show'> & {
  readonly addToMiddle: (what: Stamp) => void;
};
export function workflowCommands(
  editor: Editor,
  rules: (() => WorkflowRules | undefined) | undefined,
  { addToMiddle, put, withNew, show }: AddingStep,
) {
  const stepKind = (name: string): StepKind | undefined =>
    rules?.()?.steps.find((one) => one.name === name);
  let checked: { page: Page; check: unknown; found: readonly WorkflowProblem[] } | undefined;
  return {
    stepKind,
    /** What the app says is wrong on the page. */
    problems(): readonly WorkflowProblem[] {
      const check = rules?.()?.check;
      if (check === undefined) return [];
      const page = editor.page();
      if (checked?.page !== page || checked.check !== check)
        checked = { page, check, found: check(workflowIn(page)) };
      return checked.found;
    },
    /** Whether something may come after a thing: only after some steps nothing may. */
    goesOn(id: string): boolean {
      const now = rules?.();
      if (now?.joins === undefined || stepOf(editor.scene().family.byId.get(id)) === undefined)
        return true;
      return stepAfter(now, editor.page(), id, editor.measure) !== undefined;
    },
    /** The step or the line of the workflow that is chosen, when it is only one. */
    chosenStep(): WorkflowStep | WorkflowLine | undefined {
      const [id, second] = editor.selection();
      if (id === undefined || second !== undefined) return undefined;
      const { steps, lines } = workflowIn(editor.page());
      return [...steps, ...lines].find((one) => one.id === id);
    },
    /** A new step from a list, by a press: in a form after the chosen field, or as the last one. `false` for a kind that there is none of. */
    addStep(name: string): boolean {
      const kind = stepKind(name);
      if (kind === undefined || editor.state().fixed) return false;
      const what = stepStamp(kind, editor.measure);
      const page = editor.page();
      const paper = editor.scene().placed.get(formIn(page)?.id ?? NO_THING);
      if (paper === undefined) {
        addToMiddle(what);
        return true;
      }
      const { x, y, width, height } = paper.box;
      const made = withNew(what, { x: x + 2 * width, y: y + 2 * height }, paper);
      put({ page: behindInStack(made.page, editor.selection(), made.ids), ids: made.ids });
      show();
      return true;
    },
    /** Into how many columns the form is divided. `undefined` on a page without a form. */
    formColumns: (): number | undefined => {
      const paper = formIn(editor.page());
      return paper && (paper.stack?.columns ?? 1);
    },
    changeFormColumns(count: number): void {
      if (Number.isFinite(count)) editor.edit((page) => withFormColumns(page, soundSpan(count)));
    },
    grid(): GridLook {
      const { grid, gridSize } = editor.page();
      return { shown: grid, size: gridSize };
    },
    changeGrid({ shown, size }: Partial<GridLook>): void {
      editor.edit(
        (page) => ({
          ...page,
          grid: shown ?? page.grid,
          gridSize:
            size === undefined || !Number.isFinite(size)
              ? page.gridSize
              : Math.min(MOST_GRID, Math.max(1, size)),
        }),
        size === undefined ? {} : { group: 'grid' },
      );
    },
    changeStep(id: string, { text, data = {}, span }: StepChange): void {
      const names = Object.keys(data);
      const wrong = names.find((name) => !isDataName(name));
      if (wrong !== undefined) throw new DiagramError(`data cannot be called ${wrong}`);
      const group = `${id} step ${[...names, ...(text === undefined ? [] : ['text'])].join(' ')} ${String(span ?? '')}`;
      editor.edit(
        (page) =>
          patched(page, [id], (thing) => {
            const own = Object.entries({ ...dataOf(thing), ...data }).filter(
              (entry): entry is [string, string] => entry[1] !== undefined,
            );
            const filled = withData(thing, Object.fromEntries(own));
            const changed =
              span === undefined || filled.kind !== 'shape'
                ? filled
                : { ...filled, span: soundSpan(span) };
            return text === undefined ? changed : { ...changed, text: richOf(text) };
          }),
        { group },
      );
    },
  };
}
