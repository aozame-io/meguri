/** The next shape: what a press on an arrow beside a shape puts there, joined with a line. */
import { NO_THING, type ThingId } from '../brands';
import { add, overlaps, type Box, type Point } from '../canvas/geometry';
import { newLine, routeFor } from '../file/fresh';
import { newId } from '../id';
import { endAt, type End, type Line, type Page, type Shape } from '../model';
import { around, familyOf, type Family } from '../shapes/place';
import { cellAt, gridOf, isTable, spotOf } from '../shapes/tables';
import { stepAfter, stepStamp } from '../workflow/editing';
import { stepOf, type WorkflowRules } from '../workflow/workflow';
import { emptyScreen, isDraft } from './drafts';
import type { Editor } from './editor';
import { inserted, type Side } from './edits';
import { reformed } from './kinds';
import { sizeOf } from './newShapes';
import { AWAY } from './sideArrows';
import { WAYS } from './sideWays';
import { likeStandardLine } from './standard';

/** Room for a word on the line, such as Yes. */
const BESIDE = 80;
/** What somebody does on a screen takes more of them. */
const BESIDE_SCREEN = 160;
const BOX = 'rectangle';
/** After one of these comes a step, and hardly ever another one of them. */
export const BEFORE_STEP: ReadonlySet<string> = new Set(['rhombus', 'terminator']);

/** What the next one looks like: the same, or after a question or a start the step before it, or else a plain one. */
function patternOf(family: Family, page: Page, from: Shape): Shape {
  if (isDraft(from)) return emptyScreen(from);
  if (!BEFORE_STEP.has(from.shape)) return from;
  const before = page.things
    .filter((thing) => thing.kind === 'line')
    .filter(({ to }) => to.thing === from.id)
    .map((line) => family.byId.get(line.from.thing ?? ''))
    .find((thing) => thing?.kind === 'shape' && thing.shape === BOX && !thing.container);
  if (before?.kind === 'shape') return before;
  return reformed({ ...from, box: { ...from.box, ...sizeOf(BOX) } }, BOX);
}

const isLane = (shape: Shape): boolean => shape.container && shape.shape === 'swimlane';
const beyond = (lane: Box, next: Box, way: Point): boolean => {
  const [out, wide] = [add(lane, { x: lane.width * way.x, y: lane.height * way.y }), 1];
  const isBeside =
    way.x === 0
      ? Math.abs(next.x - lane.x) <= wide && Math.abs(next.width - lane.width) <= wide
      : Math.abs(next.y - lane.y) <= wide && Math.abs(next.height - lane.height) <= wide;
  if (!isBeside) return false;
  const edge = way.x + way.y > 0 ? out : { x: lane.x - next.width, y: lane.y - next.height };
  return Math.abs(way.x === 0 ? next.y - edge.y : next.x - edge.x) <= wide;
};
/** The lane that one comes to on that side: a cell of the same table, or a container right beside this one. */
function nextLane(family: Family, lane: Shape, way: Point): Shape | undefined {
  const spot = spotOf(family, lane);
  if (spot?.column !== undefined) {
    const found = cellAt(spot.grid, spot.row + way.y, spot.column + way.x);
    return found?.container === true ? found : undefined;
  }
  if (!isLane(lane)) return undefined;
  return (family.within.get(lane.parent ?? '') ?? []).find(
    (thing): thing is Shape =>
      thing.kind === 'shape' && isLane(thing) && beyond(lane.box, thing.box, way),
  );
}
const leaves = (box: Box, lane: Shape): boolean =>
  box.x < 0 ||
  box.y < 0 ||
  box.x + box.width > lane.box.width ||
  box.y + box.height > lane.box.height;

const layerOver = (family: Family, shape: Shape): ThingId | undefined =>
  around(family, shape).find(({ kind }) => kind === 'layer')?.id;

/** A table with the same rows and columns, and nothing written in it. */
function emptied(family: Family, table: Shape, id: ThingId): Shape[] {
  const { rows, cells } = gridOf(family, table);
  const parts = [...rows, ...cells.flat()];
  const ids = new Map([[table.id, id], ...parts.map((part) => [part.id, newId()] as const)]);
  return parts.map((part) =>
    fresh(part, { id: ids.get(part.id) ?? newId(), parent: ids.get(part.parent ?? NO_THING) }),
  );
}
/** Such a shape again, with nothing that only the first one is. */
export const fresh = (shape: Shape, change: Partial<Shape>): Shape => ({
  ...shape,
  text: [],
  component: undefined,
  role: undefined,
  told: undefined,
  means: undefined,
  mind: undefined,
  exports: undefined,
  ready: undefined,
  note: undefined,
  ...change,
});

/** A shape on one side of another, with a line from the one to the other. Out of a lane it comes into the next one. */
function continuedTo(
  page: Page,
  id: ThingId,
  side: Side,
  lineOf: (parent: ThingId, from: End, to: End) => Line,
  /** What comes next, when somebody else has said so. */
  next?: Shape,
): { page: Page; id: ThingId } | undefined {
  const family = familyOf(page.things);
  const from = family.byId.get(id);
  if (spotOf(family, from) !== undefined) return undefined;
  if (from?.kind !== 'shape' || from.parent === undefined || from.placed !== undefined)
    return undefined;
  const way = WAYS[side];
  const pattern = next ?? patternOf(family, page, from);
  const { width, height } = pattern.box;
  const gap = isDraft(from) && way.x !== 0 ? BESIDE_SCREEN : BESIDE;
  const beside = (one: Box): Point => ({
    x: one.x + (one.width - width) / 2 + way.x * ((one.width + width) / 2 + gap),
    y: one.y + (one.height - height) / 2 + way.y * ((one.height + height) / 2 + gap),
  });
  const lane = family.byId.get(from.parent);
  const isOut = (box: Box): boolean => lane?.kind === 'shape' && leaves(box, lane);
  const over =
    lane?.kind === 'shape' && isOut({ ...beside(from.box), width, height })
      ? nextLane(family, lane, way)
      : undefined;
  // As far from the edge of the next lane as the first one is from that of its own
  let spot =
    over === undefined
      ? beside(from.box)
      : add(from.box, { x: (from.box.width - width) / 2, y: (from.box.height - height) / 2 });
  const parent = over?.id ?? from.parent;
  // Beside those that were made this way before
  const across = { x: Math.abs(way.y) * (width + 20), y: Math.abs(way.x) * (height + 20) };
  const others = (family.within.get(parent) ?? []).filter((thing) => thing.kind === 'shape');
  // oxlint-disable-next-line no-restricted-syntax -- goes on until a place is free
  while (others.some(({ box }) => overlaps(box, { ...spot, width, height })))
    spot = add(spot, across);
  const copy = fresh(pattern, {
    text: next?.text ?? [],
    id: newId(),
    parent,
    box: { ...pattern.box, ...spot },
    rotation: from.rotation,
    copyOf: pattern.component === undefined ? pattern.copyOf : pattern.id,
  });
  const parts = next === undefined && isTable(from) ? emptied(family, from, copy.id) : [];
  // A lane would cover what lies in the one before it
  const home = over === undefined ? from.parent : (layerOver(family, from) ?? from.parent);
  const line = lineOf(home, endAt(id), endAt(copy.id));
  return { page: inserted(page, [copy, ...parts, line]), id: copy.id };
}

export type ContinuingOptions = {
  /** Moves the sheet as far as is needed to see what is chosen, with that much around it. */
  show: (gap?: number) => void;
  /** What steps the workflows of the app have, when it has some. */
  workflow: (() => WorkflowRules | undefined) | undefined;
  /** What stands on a side instead of a copy. `true` when it was put there. */
  onSide?: (side: Side, id: string) => boolean;
};
export const continuing = (editor: Editor, { show, workflow, onSide }: ContinuingOptions) => ({
  /** A copy of the chosen shape beside it, with a line to it; after a step of a workflow, the next one. Or the other one that is given. */
  continue(side: Side, id = editor.selection()[0], other?: Shape): void {
    const from = editor.scene().placed.get(id ?? NO_THING)?.shape;
    if (from === undefined || onSide?.(side, from.id) === true) return;
    const lineOf = (parent: ThingId, start: End, end: End): Line =>
      likeStandardLine(editor, newLine(parent, start, end, routeFor(editor.diagram())));
    const rules = workflow?.();
    const isStep =
      other === undefined && rules?.steps.some(({ name }) => name === stepOf(from)) === true;
    const kind = isStep ? stepAfter(rules, editor.page(), from.id, editor.measure) : undefined;
    // The app lets nothing come after it
    if (isStep && kind === undefined) return;
    const [step] = kind === undefined ? [] : stepStamp(kind, editor.measure);
    const next = continuedTo(editor.page(), from.id, side, lineOf, other ?? step);
    if (next === undefined) return;
    editor.edit(() => next.page, { select: [next.id] });
    // A name is all that such a screen has
    if (isDraft(from) && other === undefined) editor.set({ typing: next.id });
    // With the arrows beside it
    show(2 * AWAY);
  },
});
