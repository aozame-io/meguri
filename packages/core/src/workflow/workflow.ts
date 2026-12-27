/**
 * A drawing as the data of an app that runs what is drawn: its steps, and the lines between them. A step is a shape whose
 * data has a `step`, the name of its kind. All else on the page, such as a note, is only for the eye.
 */
import type { Box } from '../canvas/geometry';
import type { Size } from '../canvas/view';
import { plain, type Diagram, type Look, type Page, type Shape, type Thing } from '../model';
import { around, familyOf, placeOf, type Family } from '../shapes/place';

/** What an app says of a step or a line, by names. */
export type StepData = Readonly<Record<string, string>>;
/** What steps there are in the flows of an app, such as an approval. */
export type StepKind = {
  /** What the file has for it, in the data of the shape under `step`. Keep it the same for good. */
  readonly name: string;
  /** What it is called, and what a new one says. */
  readonly title: string;
  /** Its form, such as `rectangle`, `roundedRectangle`, `terminator` or `rhombus`. Left out, a rectangle. */
  readonly shape?: string | undefined;
  readonly look?: Partial<Pick<Look, 'fill' | 'stroke' | 'strokeWidth' | 'dash'>> | undefined;
  /** The data that a new one has. */
  readonly data?: StepData | undefined;
  /** How large a new one is. Left out, as large as its form usually is, or as its title needs. */
  readonly size?: Size | undefined;
  /** In a form: over how many of its columns a new one goes. Left out, one. */
  readonly span?: number | undefined;
};
export type WorkflowStep = {
  readonly id: string;
  /** The name of its kind. */
  readonly kind: string;
  readonly text: string;
  readonly data: StepData;
  /** Its place on the page. */
  readonly box: Box;
  /** In a form: over how many of its columns it goes, when that is not one. */
  readonly span?: number | undefined;
};
export type WorkflowLine = {
  readonly id: string;
  /** The ids of the steps it leads from and to; nothing where it ends beside them. */
  readonly from: string | undefined;
  readonly to: string | undefined;
  readonly text: string;
  readonly data: StepData;
};
export type Workflow = {
  readonly steps: readonly WorkflowStep[];
  readonly lines: readonly WorkflowLine[];
};
/** Something in a workflow that has to be put right before it can run. */
export type WorkflowProblem = {
  /** What is wrong, in a sentence for the one who draws. */
  readonly text: string;
  /** The id of the step or the line that it is about. */
  readonly on?: string | undefined;
};
/** What an app lets the reader do with its workflows. */
export type WorkflowRules = {
  /** The kinds of steps that there are. */
  readonly steps: readonly StepKind[];
  /** Whether a line may go from the one step to the other. Left out, any may. One that would come with the line has the `id` `''`. */
  readonly joins?: ((from: WorkflowStep, to: WorkflowStep) => boolean) | undefined;
  /** What is wrong in the workflow. It is asked again after each edit. */
  readonly check?: ((workflow: Workflow) => readonly WorkflowProblem[]) | undefined;
};

const STEP = 'step';
/** The name of the kind of step that a thing is; nothing for one that is no step. */
export function stepOf(thing: Thing | undefined): string | undefined {
  if (thing?.kind !== 'shape') return undefined;
  const kind = thing.data?.find(({ name }) => name === STEP)?.value;
  return kind === '' ? undefined : kind;
}
/** The data that the app has put there. */
export const dataOf = ({ data = [] }: Thing): StepData =>
  Object.fromEntries(data.flatMap(({ name, value }) => (name === STEP ? [] : [[name, value]])));
/** The thing with this data; it stays the step that it is. */
export function withData<T extends Thing>(thing: T, data: StepData): T {
  const kept = thing.data?.filter(({ name }) => name === STEP) ?? [];
  const own = Object.entries(data).flatMap(([name, value]) =>
    name === STEP ? [] : [{ name, value }],
  );
  const next = [...kept, ...own];
  return { ...thing, data: next.length === 0 ? undefined : next };
}
/** The shape as a step of that kind. */
export const asStep = (shape: Shape, kind: string, data: StepData): Shape =>
  withData({ ...shape, data: [{ name: STEP, value: kind }] }, data);

/** The step that a line ends at: the shape itself, or what that lies in. */
export function stepAt(family: Family, id: string | undefined): string | undefined {
  const thing = family.byId.get(id ?? '');
  if (thing === undefined) return undefined;
  return [thing, ...around(family, thing)].find((one) => stepOf(one) !== undefined)?.id;
}
/** What is written on a line, also beside its ends. */
const textOf = ({ within }: Family, line: Thing): string =>
  [line, ...(within.get(line.id) ?? [])]
    .map(({ text }) => plain(text).trim())
    .filter((text) => text !== '')
    .join(' ');

export function workflowIn(page: Page): Workflow {
  const family = familyOf(page.things);
  const steps = page.things.flatMap((thing): WorkflowStep[] => {
    const kind = stepOf(thing);
    if (kind === undefined || thing.kind !== 'shape') return [];
    const { box } = placeOf(family, thing);
    const { id, text, span } = thing;
    const step = { id, kind, text: plain(text), data: dataOf(thing), box };
    return [span === undefined ? step : { ...step, span }];
  });
  const lines = page.things.flatMap((thing): WorkflowLine[] => {
    if (thing.kind !== 'line') return [];
    const [from, to] = [thing.from, thing.to].map((end) => stepAt(family, end.thing));
    if (from === undefined && to === undefined) return [];
    return [{ id: thing.id, from, to, text: textOf(family, thing), data: dataOf(thing) }];
  });
  return { steps, lines };
}
/** The steps of a page and the lines between them, as data. Which page is counted from 0. */
export function workflowOf(diagram: Diagram, page = 0): Workflow {
  const found = diagram.pages[page];
  if (found === undefined) throw new RangeError('the drawing has no such page');
  return workflowIn(found);
}
