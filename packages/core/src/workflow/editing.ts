/** Steps in the editor: those that are put on the page, the one after another, and what the app says of one. */
import type { Measure } from '../draw/text';
import type { Editor } from '../editor/editor';
import { patched } from '../editor/edits';
import { isDataName } from '../file/about';
import { DiagramError } from '../file/error';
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
};

/** What a kind of step puts on the page. */
export const stepStamp = (kind: StepKind, measure: Measure): Shape[] => [
  newStep(kind, '', roomFor(kind, kind.title, measure)),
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

export function workflowCommands(
  editor: Editor,
  rules: (() => WorkflowRules | undefined) | undefined,
) {
  let checked: { page: Page; check: unknown; found: readonly WorkflowProblem[] } | undefined;
  return {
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
    changeStep(id: string, { text, data = {} }: StepChange): void {
      const names = Object.keys(data);
      const wrong = names.find((name) => !isDataName(name));
      if (wrong !== undefined) throw new DiagramError(`data cannot be called ${wrong}`);
      const group = `${id} step ${[...names, ...(text === undefined ? [] : ['text'])].join(' ')}`;
      editor.edit(
        (page) =>
          patched(page, [id], (thing) => {
            const own = Object.entries({ ...dataOf(thing), ...data }).filter(
              (entry): entry is [string, string] => entry[1] !== undefined,
            );
            const changed = withData(thing, Object.fromEntries(own));
            return text === undefined ? changed : { ...changed, text: richOf(text) };
          }),
        { group },
      );
    },
  };
}
