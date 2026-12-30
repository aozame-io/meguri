/** A tree that grows by the keyboard: one more shape under the chosen one, or beside it. */
import type { ThingId } from '../brands';
import { middle, overlaps, type Box } from '../canvas/geometry';
import { newId } from '../id';
import type { Line, Page, Shape } from '../model';
import { familyOf, type Family } from '../shapes/place';
import { isTable, spotOf } from '../shapes/tables';
import { stepOf } from '../workflow/workflow';
import type { AddingOptions } from './adding';
import { BEFORE_STEP, continuing, fresh, type ContinuingOptions } from './continuing';
import { emptyScreen, isDraft } from './drafts';
import type { Editor } from './editor';
import { inserted, type Side } from './edits';
import { AWAY } from './sideArrows';
import { WAYS } from './sideWays';
import type { Stamp } from './softening';

/** Between two that hang on the same one. */
export const APART = 20;
const SIDES = ['s', 'e', 'n', 'w'] as const satisfies readonly Side[];

type Branch = { readonly line: Line; readonly from: Shape; readonly to: Shape };
/** Lines from one shape to another that lies in the same thing: only those are in one row. */
function branchesOf(page: Page, family: Family): Branch[] {
  return page.things.flatMap((line) => {
    if (line.kind !== 'line') return [];
    const from = family.byId.get(line.from.thing ?? '');
    const to = family.byId.get(line.to.thing ?? '');
    return from?.kind === 'shape' &&
      to?.kind === 'shape' &&
      from !== to &&
      from.parent === to.parent
      ? [{ line, from, to }]
      : [];
  });
}

/** On which side of a shape these are: where all of them are past its edge, and least to the side. */
function sideOf(from: Box, others: readonly Box[]): Side | undefined {
  const start = middle(from);
  const found = SIDES.flatMap((side) => {
    const way = WAYS[side];
    const isPast = others.every(
      (box) =>
        (way.x > 0 && box.x >= from.x + from.width) ||
        (way.x < 0 && box.x + box.width <= from.x) ||
        (way.y > 0 && box.y >= from.y + from.height) ||
        (way.y < 0 && box.y + box.height <= from.y),
    );
    if (!isPast) return [];
    const aside = others.reduce((sum, box) => {
      const { x, y } = middle(box);
      return sum + Math.abs(way.x === 0 ? x - start.x : y - start.y);
    }, 0);
    return [{ side, aside }];
  });
  return found.toSorted((a, b) => a.aside - b.aside)[0]?.side;
}

/** The side of a shape that all stand on that hang on it. */
const growsTo = (shape: Shape, branches: readonly Branch[]): Side | undefined =>
  sideOf(
    shape.box,
    branches.flatMap(({ from, to }) => (from === shape ? to.box : [])),
  );

/** The first free place from there on, along the row. */
export function freeFrom(box: Box, others: readonly Box[], isRow: boolean): Box {
  const hit = others.find((one) => overlaps(one, box));
  if (hit === undefined) return box;
  const next = isRow ? { x: hit.x + hit.width + APART } : { y: hit.y + hit.height + APART };
  return freeFrom({ ...box, ...next }, others, isRow);
}

/** The place after this one in its row. */
const after = (shape: Shape, isRow: boolean): Box => {
  const { box } = shape;
  // The name of a screen stands above it
  const gap = isDraft(shape) ? 3 * APART : APART;
  return isRow ? { ...box, x: box.x + box.width + gap } : { ...box, y: box.y + box.height + gap };
};
/** Where the first one under a shape stands: as far from it as it is from the one that it hangs on itself. */
function under(from: Box, to: Box, side: Side): Box {
  const [a, b] = [middle(from), middle(to)];
  const way = WAYS[side];
  const [x, y] = [Math.abs(way.x) * (b.x - a.x), Math.abs(way.y) * (b.y - a.y)];
  // Between boxes of other sizes it is the gap that stays, not the way from middle to middle
  const more =
    way.x === 0 ? way.y * ((to.height - from.height) / 2) : way.x * ((to.width - from.width) / 2);
  return { ...to, x: to.x + x + Math.abs(way.x) * more, y: to.y + y + Math.abs(way.y) * more };
}

/** The page with one more like this branch, at the place or at the next free one after it. */
function withTwin(
  page: Page,
  family: Family,
  { line, to }: Pick<Branch, 'line' | 'to'>,
  { place, isRow }: { place: Box; isRow: boolean },
): { page: Page; id: ThingId } {
  const others = (family.within.get(to.parent ?? '') ?? []).flatMap((thing) =>
    // What holds others may lie behind all of them
    thing.kind === 'shape' && !thing.container ? thing.box : [],
  );
  const copy = fresh(isDraft(to) ? emptyScreen(to) : to, {
    id: newId(),
    box: freeFrom(place, others, isRow),
    copyOf: to.component === undefined ? to.copyOf : to.id,
  });
  const joined: Line = {
    ...line,
    id: newId(),
    text: [],
    via: [],
    told: undefined,
    means: undefined,
    role: undefined,
    to: { ...line.to, thing: copy.id },
  };
  return { page: inserted(page, [copy, joined]), id: copy.id };
}

/** The next shape on a side, as the arrows beside a shape put it there, and those that go by the tree. */
export function growing(
  editor: Editor,
  options: ContinuingOptions & Pick<AddingOptions, 'withNew'>,
) {
  const { show, workflow } = options;
  const arrows = continuing(editor, options);
  const next = (side: Side, id: ThingId): void => {
    arrows.continue(side, id);
  };
  /** The only chosen shape, with the branches of the page. */
  const now = () => {
    const [only, second] = editor.selection();
    const page = editor.page();
    const family = familyOf(page.things);
    const shape = second === undefined ? family.byId.get(only ?? '') : undefined;
    if (shape?.kind !== 'shape' || spotOf(family, shape) !== undefined) return undefined;
    return { page, family, shape, branches: branchesOf(page, family) };
  };
  const isStep = (shape: Shape): boolean =>
    workflow?.()?.steps.some(({ name }) => name === stepOf(shape)) === true;
  const twin = (
    { page, family }: { page: Page; family: Family },
    branch: Pick<Branch, 'line' | 'to'>,
    at: { place: Box; isRow: boolean },
  ): void => {
    const made = withTwin(page, family, branch, at);
    editor.edit(() => made.page, { select: [made.id] });
    if (isDraft(branch.to)) editor.set({ typing: made.id });
    show(2 * AWAY);
  };
  /** Whether this has to come about like any next shape: a table with its cells, a step as the app has it. */
  const isOwn = ({ from, to }: Branch): boolean => isTable(to) || isStep(from) || isStep(to);
  /** Whether what comes under the end of this looks like it: after a question or a start comes something else. */
  const goesOn = (trunk: Branch): boolean => !isOwn(trunk) && !BEFORE_STEP.has(trunk.to.shape);
  return {
    ...arrows,
    /** Whether the chosen shape hangs on another one. */
    hasTrunk(): boolean {
      const at = now();
      return at?.branches.some(({ to }) => to === at.shape) === true;
    },
    /** Something from a list, joined with the chosen shape, on the side that the others there stand on. `false` when nothing can be joined so. */
    addJoined(what: Stamp): boolean {
      const at = now();
      if (at === undefined || editor.state().fixed) return false;
      const made = options.withNew(what, middle(at.shape.box), undefined);
      const [id, second] = made.ids;
      const other = made.page.things.find((thing) => thing.id === id);
      if (second !== undefined || other?.kind !== 'shape') return false;
      const trunk = at.branches.find(({ to }) => to === at.shape);
      const side = at.branches.some(({ from }) => from === at.shape)
        ? growsTo(at.shape, at.branches)
        : trunk && growsTo(trunk.from, at.branches);
      // Below an icon there is its name, which the line would run over
      const isNamedBelow = at.shape.textLook.beside.y > 0;
      arrows.continue(side ?? (isNamedBelow ? 'e' : 's'), at.shape.id, other);
      return true;
    },
    /** One more under the chosen shape: after the others there, or else on the side the tree grows to. */
    addChild(): void {
      const at = now();
      if (at === undefined) return;
      const { shape, branches } = at;
      const own = branches.filter(({ from }) => from === shape);
      const trunk = branches.find(({ to }) => to === shape);
      const side =
        own.length > 0 ? growsTo(shape, branches) : trunk && growsTo(trunk.from, branches);
      // One screen after the other goes along, as they are read
      const first = isDraft(shape) ? 'e' : 's';
      const isRow = WAYS[side ?? 's'].x === 0;
      const last = own.toSorted((a, b) =>
        isRow ? b.to.box.x - a.to.box.x : b.to.box.y - a.to.box.y,
      )[0];
      if (side !== undefined && last !== undefined && !isOwn(last))
        twin(at, last, { place: after(last.to, isRow), isRow });
      else if (side !== undefined && trunk !== undefined && own.length === 0 && goesOn(trunk)) {
        const line = { ...trunk.line, from: { ...trunk.line.from, thing: shape.id } };
        twin(at, { line, to: shape }, { place: under(trunk.from.box, shape.box, side), isRow });
      } else next(side ?? first, shape.id);
    },
    /** One more beside the chosen shape, that hangs on the same one. */
    addSibling(): void {
      const at = now();
      const trunk = at?.branches.find(({ to }) => to === at.shape);
      if (at === undefined || trunk === undefined) return;
      const side = growsTo(trunk.from, at.branches) ?? growsTo(trunk.from, [trunk]) ?? 's';
      if (isOwn(trunk)) next(side, trunk.from.id);
      else {
        const isRow = WAYS[side].x === 0;
        twin(at, trunk, { place: after(trunk.to, isRow), isRow });
      }
    },
  };
}
