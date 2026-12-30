/** A drawing made of the steps and lines that an app has as data. */
import { NO_THING, ThingId, sure } from '../brands';
import type { Box, Point } from '../canvas/geometry';
import { soundSpan } from '../columns';
import { guessed, type Measure } from '../draw/text';
import { formNameOf, freshShape, sizeOf } from '../editor/newShapes';
import { isDataName } from '../file/about';
import { DiagramError } from '../file/error';
import { newLine } from '../file/fresh';
import { newId } from '../id';
import {
  endAt,
  endOn,
  newPage,
  richOf,
  type Diagram,
  type End,
  type Line,
  type Shape,
} from '../model';
import { placing } from '../written/placing';
import { portsOf } from '../written/ports';
import { sizeOf as sizeFor } from '../written/sizes';
import type { Sketch, SketchNode } from '../written/sketch';
import { asStep, withData, type StepData, type StepKind, type WorkflowStep } from './workflow';

/** What an app has to say of its steps: those of `workflowOf` have all of it. */
export type WorkflowDraft = {
  readonly steps: readonly (Pick<WorkflowStep, 'id' | 'kind'> &
    Partial<Pick<WorkflowStep, 'text' | 'data' | 'box'>>)[];
  readonly lines: readonly {
    readonly id?: string | undefined;
    readonly from: string | undefined;
    readonly to: string | undefined;
    readonly text?: string | undefined;
    readonly data?: StepData | undefined;
  }[];
};
type DraftStep = WorkflowDraft['steps'][number];
export type FromWorkflowOptions = {
  /** What steps there are, for the form, the color and the title of each. */
  readonly steps: readonly StepKind[];
  /** Which way it goes, when the steps have no places. Left out, to the right. */
  readonly direction?: 'right' | 'down' | undefined;
  /** The name of the page. */
  readonly name?: string | undefined;
  /** How wide a text is. Left out, it is guessed, as on a server. */
  readonly measure?: Measure | undefined;
};

/** A new step of that kind, as it comes out of the list of shapes. */
export function newStep(kind: StepKind, layer: ThingId, box: Box): Shape {
  const shape = freshShape(kind.shape ?? 'rectangle', layer, box);
  const made = { ...shape, text: richOf(kind.title), look: { ...shape.look, ...kind.look } };
  const step = asStep(made, kind.name, kind.data ?? {});
  return kind.span === undefined ? step : { ...step, span: soundSpan(kind.span) };
}
/** As large as its kind says, or as one from the list, or as its text needs. */
export function roomFor(
  { shape = 'rectangle', size }: StepKind,
  text: string,
  measure: Measure,
): Box {
  if (size !== undefined) return { x: 0, y: 0, ...size };
  const node = { id: '', label: text, shape: formNameOf(shape), group: undefined };
  const [usual, needed] = [sizeOf(shape), sizeFor(node, measure)];
  return {
    x: 0,
    y: 0,
    width: Math.max(usual.width, needed.width),
    height: Math.max(usual.height, needed.height),
  };
}

const NO_BOX: Box = { x: 0, y: 0, width: 0, height: 0 };
const APART = 60;
const endOf = (id: string | undefined, at: Point | undefined): End | undefined =>
  id === undefined ? undefined : endAt(sure(ThingId, id), at);
/** Where a line ends that leads to no step: on the right of the one it comes from, or on the left of where it goes. */
const beside = ({ x, y, width, height }: Box, side: 1 | -1): End =>
  endOn({ x: side === 1 ? x + width + APART : x - APART, y: y + height / 2 });

/** What a file could not hold, or what would make another drawing of it. */
export function checked({ steps, lines }: WorkflowDraft): void {
  const ids = [...steps, ...lines].flatMap(({ id }) => id ?? []);
  const twice = ids.find((id, i) => ids.indexOf(id) !== i);
  if (twice !== undefined) throw new DiagramError(`two steps or lines have the id ${twice}`);
  const known = new Set(steps.map(({ id }) => id));
  const other = lines
    .flatMap(({ from, to }) => [from, to])
    .find((id) => id !== undefined && !known.has(id));
  if (other !== undefined) throw new DiagramError(`a line ends at ${other}, which is no step`);
  const name = [...steps, ...lines]
    .flatMap(({ data = {} }) => Object.keys(data))
    .find((one) => !isDataName(one));
  if (name !== undefined) throw new DiagramError(`data cannot be called ${name}`);
}

/**
 * A drawing of a workflow. The steps stand where their `box` says; when one of them has none, all get their places by the
 * lines. A kind that is not among `steps` is a plain rectangle, and keeps its name.
 */
export function diagramFromWorkflow(
  workflow: WorkflowDraft,
  { steps: kinds, direction = 'right', name = 'Page-1', measure = guessed }: FromWorkflowOptions,
): Diagram {
  checked(workflow);
  const page = newPage(name);
  const layer = page.things[0]?.id ?? NO_THING;
  const textOf = ({ text, kind }: DraftStep): string =>
    text ?? kinds.find((one) => one.name === kind)?.title ?? kind;
  const kindOf = ({ kind }: DraftStep): StepKind =>
    kinds.find((one) => one.name === kind) ?? { name: kind, title: kind };

  const nodes = workflow.steps.map((step): SketchNode => ({
    id: sure(ThingId, step.id),
    label: textOf(step),
    shape: '',
    size: roomFor(kindOf(step), textOf(step), measure),
    group: undefined,
  }));
  const joins = workflow.lines.map(({ from, to, text = '' }) =>
    from === undefined || to === undefined
      ? undefined
      : { from, to, label: text, start: 'none', end: 'classic' },
  );
  const edges = joins.filter((edge) => edge !== undefined);
  const sketch: Sketch = { nodes, edges, groups: [], direction };
  const isPlaced = workflow.steps.every(({ box }) => box !== undefined);
  const found = isPlaced ? undefined : placing(sketch, measure)().boxes;
  const ports = found && portsOf(sketch, found);
  const boxes = new Map(workflow.steps.map(({ id, box }) => [id, found?.get(id) ?? box ?? NO_BOX]));

  const boxOf = (id = ''): Box => boxes.get(id) ?? NO_BOX;

  const shapes = workflow.steps.map((step): Shape => {
    const made = newStep(kindOf(step), layer, boxOf(step.id));
    const shape = { ...made, id: sure(ThingId, step.id), text: richOf(textOf(step)) };
    return step.data === undefined ? shape : withData(shape, step.data);
  });
  const lines = workflow.lines.map((line, i): Line => {
    const edge = joins[i];
    const at = edge && ports?.get(edge);
    const from = endOf(line.from, at?.from) ?? beside(boxOf(line.to), -1);
    const to = endOf(line.to, at?.to) ?? beside(boxOf(line.from), 1);
    const made = {
      ...newLine(layer, from, to, 'around'),
      id: line.id === undefined ? newId() : sure(ThingId, line.id),
    };
    return withData({ ...made, text: richOf(line.text ?? '') }, line.data ?? {});
  });
  return { pages: [{ ...page, things: [...page.things, ...shapes, ...lines] }], kept: undefined };
}
