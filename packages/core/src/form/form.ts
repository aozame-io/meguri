import { NO_THING, ThingId, sure } from '../brands';
import { soundSpan } from '../columns';
/**
 * A form as a drawing, and a drawing as a form. A field is a step (workflow.ts) that lies on the paper of the form, whose
 * columns give it its place. What a field looks like when it is filled in is up to the app.
 */
import { guessed, type Measure } from '../draw/text';
import { FRAME, freshShape, STACK } from '../editor/newShapes';
import { settled } from '../editor/settling';
import { membersOf } from '../editor/stackParts';
import { newPage, richOf, type Diagram, type Shape } from '../model';
import { familyOf } from '../shapes/place';
import { checked, newStep, roomFor } from '../workflow/made';
import { withData, workflowIn, type StepKind, type WorkflowStep } from '../workflow/workflow';
import { asForm, formIn } from './paper';

export type FormField = WorkflowStep & {
  /** Over how many of the columns of the form it goes. */
  readonly span: number;
};
export type Form = {
  /** How many fields have room beside each other, when each goes over one column. */
  readonly columns: number;
  /** In the order that they are filled in. */
  readonly fields: readonly FormField[];
};
/** What an app has to say of a field: those of `formOf` have all of it. */
export type FormDraft = readonly (Pick<WorkflowStep, 'id' | 'kind'> &
  Partial<Pick<WorkflowStep, 'text' | 'data' | 'span'>>)[];
export type FromFormOptions = {
  /** What fields there are, as the steps of a workflow. Give each a `size`: its height is the one that the app draws it with. */
  readonly steps: readonly StepKind[];
  /** How many columns the form has. Left out, one. */
  readonly columns?: number | undefined;
  /** How wide the form is on the drawing. Left out, 600. */
  readonly width?: number | undefined;
  /** The name of the page. */
  readonly name?: string | undefined;
  /** How wide a text is. Left out, it is guessed, as on a server. */
  readonly measure?: Measure | undefined;
};

const [WIDTH, PADDING, GAP, LEAST] = [600, 24, 16, 160];
const SIDES = { top: PADDING, right: PADDING, bottom: PADDING, left: PADDING };

/** The paper for the fields, as high as they are, with room for the first one. */
function newPaper(layer: ThingId, columns: number, width: number): Shape {
  const shape = freshShape(FRAME, layer, { x: 0, y: 0, width, height: LEAST });
  return asForm({
    ...shape,
    stack: { ...STACK, way: 'row', columns, gap: GAP, padding: SIDES },
    sizing: { height: 'content', leastHeight: LEAST },
    look: { ...shape.look, stroke: '#c5ccd6' },
  });
}

/** A drawing of a form, to be changed in an editor. With no fields it is an empty one to begin with. */
export function diagramFromForm(
  fields: FormDraft,
  { steps: kinds, columns = 1, width = WIDTH, name = 'Page-1', measure = guessed }: FromFormOptions,
): Diagram {
  checked({ steps: fields, lines: [] });
  const page = newPage(name);
  const paper = newPaper(page.things[0]?.id ?? NO_THING, soundSpan(columns), width);
  const shapes = fields.map(({ id, kind: called, text, data, span }): Shape => {
    const kind = kinds.find((one) => one.name === called) ?? { name: called, title: called };
    const made = newStep(kind, paper.id, roomFor(kind, text ?? kind.title, measure));
    const shape = {
      ...made,
      id: sure(ThingId, id),
      text: text === undefined ? made.text : richOf(text),
    };
    const filled = data === undefined ? shape : withData(shape, data);
    return span === undefined ? filled : { ...filled, span: soundSpan(span) };
  });
  const next = { ...page, things: [...page.things, paper, ...shapes] };
  return { pages: [settled(page, next, measure)], kept: undefined };
}

/**
 * The fields of a page as data, to draw the form from and to look at what was sent. Those that lie beside the paper come
 * last, from the top to the bottom, so that none is lost.
 */
export function formOf(diagram: Diagram, page = 0): Form {
  const found = diagram.pages[page];
  if (found === undefined) throw new RangeError('the drawing has no such page');
  const paper = formIn(found);
  const columns = paper?.stack?.columns ?? 1;
  const steps = new Map(workflowIn(found).steps.map((step) => [step.id, step]));
  const inside = (paper === undefined ? [] : membersOf(familyOf(found.things), paper)).flatMap(
    ({ id }) => steps.get(id) ?? [],
  );
  const known = new Set(inside);
  const beside = [...steps.values()]
    .filter((step) => !known.has(step))
    .toSorted((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
  const spanned = (step: WorkflowStep): FormField => ({
    ...step,
    span: Math.min(columns, step.span ?? 1),
  });
  return { columns, fields: [...inside, ...beside].map(spanned) };
}
