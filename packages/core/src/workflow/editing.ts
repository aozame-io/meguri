/** Steps in the editor: those that are put on the page, the one after another, and what the app says of one. */
import type { Measure } from '../draw/text';
import type { Editor } from '../editor/editor';
import { patched } from '../editor/edits';
import { isDataName } from '../file/about';
import { DiagramError } from '../file/error';
import { richOf, type Shape } from '../model';
import { newStep, roomFor } from './made';
import {
  dataOf,
  stepOf,
  withData,
  workflowIn,
  type StepKind,
  type WorkflowLine,
  type WorkflowStep,
} from './workflow';

/** What an app lets the reader do with its workflows. */
export type WorkflowRules = {
  /** The kinds of steps that there are. */
  readonly steps: readonly StepKind[];
};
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
/** What comes after a step with a press on the arrow beside it: the same, or after a question or a start something to do. */
export function stepAfter({ steps }: WorkflowRules, from: Shape, measure: Measure) {
  const own = steps.find(({ name }) => name === stepOf(from));
  if (own === undefined) return undefined;
  const next = BEFORE_WORK.has(own.shape)
    ? (steps.find(({ shape }) => !BEFORE_WORK.has(shape)) ?? own)
    : own;
  return stepStamp(next, measure)[0];
}

export const workflowCommands = (editor: Editor) => ({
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
});
