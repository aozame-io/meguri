/** What is done in a mind map: it grows by the keyboard, and its branches are gone through, folded and hung on others. */
import { NO_THING, type ThingId } from '../brands';
import { middle, type Point } from '../canvas/geometry';
import { newLine, newShape } from '../file/fresh';
import { newId } from '../id';
import { BRANCHES, MIDDLE } from '../mindColors';
import { endAt, NO_ARROW, richOf, type Line, type Page, type Shape } from '../model';
import { familyOf } from '../shapes/place';
import { spotOf } from '../shapes/tables';
import { fresh } from './continuing';
import { isDraft } from './drafts';
import type { Editor } from './editor';
import { inserted, patched, removed, type Side } from './edits';
import { canBeLaidOut } from './layouts';
import { firstWriting } from './lineTexts';
import { branchOf, isLeftOf, mindOf, sizeFor, type Mind } from './minds';
import { AWAY } from './sideArrows';

const TEXT = 14;

/** What a new one looks like: as the others beside it, and a branch of the middle has the next color. */
function lookOf({ root, next, into }: Mind, from: Shape, parent: ThingId): Shape {
  const others = next.get(from.id) ?? [];
  const last =
    others.at(-1) ?? (into.has(from.id) && into.get(from.id)?.from !== root ? from : undefined);
  const color = BRANCHES[others.length % BRANCHES.length] ?? BRANCHES[0];
  const isOurs = BRANCHES.some(
    ({ fill, stroke }) => last?.look.fill === fill && last.look.stroke === stroke,
  );
  const isFirst = from === root;
  if (last !== undefined)
    return isFirst && isOurs ? { ...last, look: { ...last.look, ...color } } : last;
  const plain = newShape('rectangle', parent, { x: 0, y: 0, width: 0, height: 0 });
  const { stroke } = from.look;
  const own = isFirst ? color : { stroke };
  return { ...plain, look: { ...plain.look, rounded: true, ...own } };
}
/** The line to it: as the one to another one beside it. */
function lineTo({ next, into }: Mind, from: Shape, made: Shape, parent: ThingId): Line {
  const other = (next.get(from.id) ?? []).at(-1);
  const like = into.get(other?.id ?? from.id)?.line;
  const ends = [endAt(from.id), endAt(made.id)] as const;
  const line = newLine(parent, ...ends, 'orthogonal');
  const { stroke } = made.look;
  if (like === undefined)
    return {
      ...line,
      curved: true,
      end: NO_ARROW,
      look: { ...line.look, stroke, strokeWidth: 2 },
    };
  const was = into.get(other?.id ?? from.id)?.to.look.stroke;
  const look = like.look.stroke === was ? { ...like.look, stroke } : like.look;
  const { route, curved, start, end, body } = like;
  return { ...line, route, curved, start, end, body, look };
}

/** Folds what comes from it away, or shows it again but for what is folded in there. */
function branchFolded(page: Page, mind: Mind, id: ThingId, collapsed: boolean): Page {
  const isOver = (shape: Shape): boolean => {
    const from = mind.into.get(shape.id)?.from;
    if (from === undefined) return false;
    return (from.id === id ? collapsed : from.collapsed) || isOver(from);
  };
  const shapes = new Map(mind.all.map((shape) => [shape.id, isOver(shape)]));
  const lines = new Map(
    [...mind.into].map(([to, { line }]) => [line.id, shapes.get(to) === true] as const),
  );
  const inside = new Set(branchOf(mind, id).slice(1));
  const ids = [...inside, ...[...inside].flatMap((one) => mind.into.get(one)?.line.id ?? []), id];
  return patched(page, ids, (thing) => {
    if (thing.id === id) return thing.kind === 'shape' ? { ...thing, collapsed } : thing;
    return { ...thing, hidden: (shapes.get(thing.id) ?? lines.get(thing.id)) === true };
  });
}

/** The page where a branch hangs on another shape of its map, as the last one there; `undefined` where it cannot. */
export function hungOn(page: Page, id: ThingId, to: ThingId): Page | undefined {
  const mind = mindOf(page, id);
  const way = mind?.into.get(id);
  if (mind === undefined || way === undefined || way.from.id === to) return undefined;
  if (!mind.all.some((shape) => shape.id === to) || branchOf(mind, id).includes(to))
    return undefined;
  const open = familyOf(page.things).byId.get(to);
  const ready =
    open?.kind === 'shape' && open.collapsed ? branchFolded(page, mind, to, false) : page;
  const last = mind.next.get(to)?.at(-1);
  return patched(ready, [way.line.id, id], (thing) => {
    if (thing.kind === 'line') return { ...thing, from: endAt(to) };
    if (thing.kind !== 'shape' || last === undefined || to === mind.root.id) return thing;
    // By its middle it comes after the others
    const y = middle(last.box).y + 1 - thing.box.height / 2;
    return { ...thing, box: { ...thing.box, y } };
  });
}

/** The side of the middle with less on it, and the right one where both are the same. */
const lighter = ({ root, next }: Mind): boolean => {
  const first = next.get(root.id) ?? [];
  return 2 * first.filter((shape) => isLeftOf(root, shape)).length < first.length;
};

export type GrowsTo = 'child' | 'sibling';
export function mindCommands(
  editor: Editor,
  { show, center }: { show: (gap?: number) => void; center: () => Point },
) {
  /** The only chosen shape, when it is in a mind map. */
  const now = (id = editor.selection()[0]): { mind: Mind; shape: Shape } | undefined => {
    if (editor.selection().length > 1) return undefined;
    const mind = mindOf(editor.page(), id);
    const shape = mind?.all.find((one) => one.id === id);
    return mind && shape && { mind, shape };
  };
  const choose = (shape: Shape | undefined): void => {
    if (shape === undefined) return;
    editor.select([shape.id]);
    show();
  };
  const grow = (mind: Mind, from: Shape, after: Shape | undefined, isLeft: boolean): void => {
    const { parent } = from;
    if (parent === undefined || editor.state().fixed) return;
    const like = lookOf(mind, from, parent);
    const empty = fresh(like, { id: newId(), parent, hidden: false, collapsed: false });
    const size = sizeFor(empty, editor.measure);
    const beside = middle((after ?? from).box);
    const own = (mind.next.get(from.id) ?? []).filter(
      (shape) => from !== mind.root || isLeftOf(mind.root, shape) === isLeft,
    );
    // Only the order counts: the map finds the place itself
    const y =
      after === undefined
        ? Math.max(beside.y, ...own.map(({ box }) => middle(box).y)) + 1
        : beside.y + 0.5;
    const x =
      from === mind.root ? middle(from.box).x + (isLeft ? -size.width : size.width) : beside.x;
    const made = {
      ...empty,
      box: { ...size, x: x - size.width / 2, y: y - size.height / 2 },
    };
    editor.edit(
      (page) => {
        const open = from.collapsed ? branchFolded(page, mind, from.id, false) : page;
        return inserted(open, [made, lineTo(mind, from, made, parent)]);
      },
      // What is written in it then belongs to the same step
      { select: [made.id], group: firstWriting(made.id) },
    );
    editor.set({ typing: made.id });
    show(2 * AWAY);
  };
  const branchOut = (kind: GrowsTo, id?: ThingId): boolean => {
    const at = now(id);
    if (at === undefined) return false;
    const { mind, shape } = at;
    const { root, next, into } = mind;
    const from = into.get(shape.id)?.from;
    if (kind === 'child' || from === undefined) {
      grow(mind, shape, undefined, shape === root ? lighter(mind) : isLeftOf(root, shape));
      return true;
    }
    const isLeft = isLeftOf(root, shape);
    const isLast =
      (next.get(root.id) ?? []).findLast((one) => isLeftOf(root, one) === isLeft) === shape;
    // After the last one on a side it goes on where there is less, so that both sides get about as long
    if (from === root && isLast) grow(mind, root, undefined, lighter(mind));
    else grow(mind, from, shape, isLeft);
    return true;
  };
  return {
    /** Whether the chosen shape is in a mind map, and what can be done with it there. */
    mind(): { isRoot: boolean; canFold: boolean; isFolded: boolean } | undefined {
      const at = now();
      if (at === undefined) return undefined;
      const { mind, shape } = at;
      const isRoot = shape === mind.root;
      const hasMore = (mind.next.get(shape.id)?.length ?? 0) > 0;
      return { isRoot, canFold: !isRoot && hasMore, isFolded: shape.collapsed };
    },
    branchOut,
    /** An arrow beside a shape of a map: away from the middle what comes from it, and else one more beside it. */
    branchTo(side: Side, id: ThingId): boolean {
      const at = now(id);
      if (at === undefined) return false;
      const { mind, shape } = at;
      const isAcross = side === 'e' || side === 'w';
      if (shape === mind.root)
        grow(mind, shape, undefined, isAcross ? side === 'w' : lighter(mind));
      else
        branchOut(
          isAcross && (side === 'w') === isLeftOf(mind.root, shape) ? 'child' : 'sibling',
          id,
        );
      return true;
    },
    /** Goes to the one that lies there. `false` beside a map, where an arrow key moves what is chosen. */
    stepInMind(way: Point): boolean {
      const at = now();
      if (at === undefined) return false;
      const { mind, shape } = at;
      const { root, next, into } = mind;
      const from = into.get(shape.id)?.from;
      if (way.x !== 0) {
        const isLeft = way.x < 0;
        const isOut = shape === root || isLeftOf(root, shape) === isLeft;
        const inner = shape.collapsed ? [] : (next.get(shape.id) ?? []);
        const own = shape === root ? inner.filter((one) => isLeftOf(root, one) === isLeft) : inner;
        choose(isOut ? own[Math.floor((own.length - 1) / 2)] : from);
        return true;
      }
      if (from === undefined) return true;
      // Also into the next branch, as they stand below each other
      const depthOf = (one: Shape): number => {
        const over = into.get(one.id)?.from;
        return over === undefined ? 0 : 1 + depthOf(over);
      };
      const depth = depthOf(shape);
      const row = mind.all.filter(
        (one) =>
          !one.hidden && depthOf(one) === depth && isLeftOf(root, one) === isLeftOf(root, shape),
      );
      const sorted = row.toSorted((a, b) => middle(a.box).y - middle(b.box).y);
      choose(sorted[sorted.indexOf(shape) + way.y]);
      return true;
    },
    /** The one that it comes from. */
    chooseTrunk(): boolean {
      const at = now();
      choose(at?.mind.into.get(at.shape.id)?.from);
      return at !== undefined;
    },
    foldBranch(id = editor.selection()[0]): boolean {
      const mind = mindOf(editor.page(), id);
      const shape = mind?.all.find((one) => one.id === id);
      if (mind === undefined || shape === undefined) return false;
      if (shape === mind.root || (mind.next.get(shape.id) ?? []).length === 0) return false;
      editor.edit((page) => branchFolded(page, mind, shape.id, !shape.collapsed));
      return true;
    },
    /** Takes an empty one away that nothing was written in. `false` when it is none. */
    dropEmpty(id: ThingId): boolean {
      const mind = mindOf(editor.page(), id);
      const from = mind?.into.get(id)?.from;
      if (from === undefined || (mind?.next.get(id)?.length ?? 0) > 0) return false;
      editor.edit((page) => removed(page, [id]), { select: [from.id], group: firstWriting(id) });
      return true;
    },
    /** Whether the chosen shape can be the middle of a new one. */
    canBeMind(): boolean {
      const [shape, second] = editor.chosen();
      if (shape?.kind !== 'shape' || second !== undefined || !canBeLaidOut(shape)) return false;
      const { family } = editor.scene();
      if (shape.container || shape.shape === 'group' || isDraft(shape)) return false;
      return spotOf(family, shape) === undefined && now() === undefined;
    },
    /** Makes the chosen shape the middle of one, or leaves all of its map where it stands from now on. */
    setMind(on: boolean): void {
      const id = on ? editor.selection()[0] : now()?.mind.root.id;
      editor.edit((page) =>
        patched(page, [id ?? NO_THING], (thing) =>
          thing.kind === 'shape' ? { ...thing, mind: on ? true : undefined } : thing,
        ),
      );
    },
    /** A new one in the middle of what is seen, with its text ready to be written over. */
    beginMind(text: string): void {
      const at = center();
      const plain = newShape('ellipse', editor.layer(), { ...at, width: 0, height: 0 });
      const textLook = { ...plain.textLook, bold: true, size: TEXT };
      const look = { ...plain.look, ...MIDDLE };
      const root = { ...plain, mind: true, text: richOf(text), textLook, look };
      const { width, height } = sizeFor(root, editor.measure);
      const box = {
        x: Math.round(at.x - width / 2),
        y: Math.round(at.y - height / 2),
        width,
        height,
      };
      editor.edit((page) => inserted(page, [{ ...root, box }]), {
        select: [root.id],
        group: firstWriting(root.id),
      });
      editor.set({ typing: root.id });
    },
  };
}
