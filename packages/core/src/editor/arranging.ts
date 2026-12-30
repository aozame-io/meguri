/** The commands that bring several things in order: lined up, in groups, locked. */
import { NO_THING, type ThingId } from '../brands';
import { middle, type Box } from '../canvas/geometry';
import type { Mark } from '../canvas/marks';
import { parted } from '../lines/parting';
import type { Page, Shape, Thing } from '../model';
import type { Ordering } from '../ordering';
import { around, familyOf, isLocked } from '../shapes/place';
import { CELL, isTable, ROW } from '../shapes/tables';
import { slideBox } from '../slide';
import { topmost } from './copies';
import type { Editor } from './editor';
import { patched } from './edits';
import { foreseenMarks } from './glowMarks';
import { grouped, isGroup, ungrouped } from './groups';
import {
  canBeLaidOut,
  LAYOUT_SPACE,
  laidOut,
  linesAt,
  type LayoutName,
  type LayoutSpace,
} from './layouts';
import { aligned, gapsIn, sameSize, spaced, spreadOut, type AlignTo, type Axis } from './lineUp';
import { placedAt } from './sizes';

const MOST_MEASURED = 500;

const withLock = (page: Page, ids: Iterable<string>, locked: boolean): Page =>
  patched(page, ids, (thing): Thing => (thing.locked === locked ? thing : { ...thing, locked }));
/** Layers are locked and opened in their own list. */
const lockedIn = (page: Page): string[] =>
  page.things.flatMap((thing) => (thing.locked && thing.kind !== 'layer' ? [thing.id] : []));

/** With its middle where the other one has it. */
const inPlaceOf = (box: Box, other: Box): Box => {
  const { x, y } = middle(other);
  return { ...box, x: x - box.width / 2, y: y - box.height / 2 };
};

export function arranging(editor: Editor) {
  const shapes = (): ThingId[] => {
    const { placed } = editor.scene();
    return topmost(editor.page(), editor.selection()).filter((id) => placed.has(id));
  };
  /** Stays for the next layout, and is no part of the drawing. */
  let space = LAYOUT_SPACE;
  /** Laid out, and with the lines at what moved beside each other. */
  const laidApart = (page: Page, name: LayoutName): Page => {
    const places = forPlaces();
    return parted(laidOut(page, places, name, space), linesAt(page, places));
  };
  /** The chosen shapes with their boxes: as they are seen, or before their turn. */
  const boxes = (turned: boolean): Map<ThingId, Box> => {
    const { placed } = editor.scene();
    return new Map(
      shapes().flatMap((id): [ThingId, Box][] => {
        const box = turned ? editor.bounds([id]) : placed.get(id)?.box;
        return box === undefined ? [] : [[id, box]];
      }),
    );
  };
  /** What a single shape is lined up with: the shape that it lies in, or the slide. */
  const frame = (): Box | undefined => {
    const { family, placed } = editor.scene();
    const [id, second] = boxes(true).keys();
    const thing = id === undefined || second !== undefined ? undefined : family.byId.get(id);
    if (thing?.kind !== 'shape' || thing.placed !== undefined) return undefined;
    const outer = family.byId.get(thing.parent ?? '');
    if (outer?.kind === 'layer') return slideBox(editor.page());
    const home = placed.get(outer?.id ?? NO_THING);
    // A group is only as large as what is in it, and in auto layout the frame finds the places
    if (home === undefined || home.shape.shape === 'group' || home.shape.stack !== undefined)
      return undefined;
    return home.rotation === 0 ? home.box : undefined;
  };
  /** What a layout finds places for: the chosen ones, what lies in one chosen container, or all of the layer. */
  const forLayout = (): ThingId[] => {
    const page = editor.page();
    const { byId, within } = familyOf(page.things);
    const chosen = topmost(page, editor.selection()).filter((id) => canBeLaidOut(byId.get(id)));
    if (chosen.length > 1) return chosen;
    // Only a line, or a text on one, is chosen: that is not about all that stands on the layer
    if (chosen.length === 0 && editor.selection().length > 0) return [];
    const [home] = chosen;
    const inside = within.get(home ?? editor.layer()) ?? [];
    if (home !== undefined) {
      const thing = byId.get(home);
      const ids = new Set(inside.map(({ id }) => id));
      // A frame of a screen has places of its own, or goes by its auto layout: only what is joined is laid out
      const isJoined = page.things.some(
        (one) =>
          one.kind === 'line' &&
          ids.has(one.from.thing ?? NO_THING) &&
          ids.has(one.to.thing ?? NO_THING),
      );
      if (!isJoined || (thing?.kind === 'shape' && thing.stack !== undefined)) return [];
    }
    return inside.flatMap((thing) => (canBeLaidOut(thing) ? [thing.id] : []));
  };
  const forPlaces = (): Map<string, Box> => {
    const { placed } = editor.scene();
    return new Map(
      forLayout().flatMap((id): [string, Box][] => {
        const box = placed.has(id) ? editor.bounds([id]) : undefined;
        return box === undefined ? [] : [[id, box]];
      }),
    );
  };
  /** The chosen containers that can lay out what lies in them. */
  const holding = (): Shape[] =>
    editor
      .chosen()
      .flatMap((thing) =>
        thing.kind === 'shape' && thing.container && thing.stack === undefined && !isTable(thing)
          ? [thing]
          : [],
      );
  /** The container or the group that the chosen thing lies in. */
  const home = (): ThingId | undefined => {
    const { family } = editor.scene();
    const [thing] = editor.chosen();
    if (thing === undefined) return undefined;
    return around(family, thing).find(
      (one) =>
        one.kind === 'shape' && one.shape !== ROW && one.shape !== CELL && !isLocked(family, one),
    )?.id;
  };
  return {
    hasHome: (): boolean => home() !== undefined,
    chooseHome(): void {
      const id = home();
      if (id !== undefined) editor.select([id]);
    },
    inLayout: (): number => forLayout().length,
    layoutSpace: (): LayoutSpace => space,
    setLayoutSpace(change: Partial<LayoutSpace>): void {
      space = { ...space, ...change };
    },
    layOut(name: LayoutName): void {
      editor.edit((page) => laidApart(page, name));
    },
    /** Shows where a layout would put everything, before anything is done; without a name, nothing any more. */
    foresee(name: LayoutName | undefined): void {
      const foreseen = name && {
        ids: forLayout(),
        page: laidApart(editor.page(), name),
      };
      editor.set({ foreseen });
    },
    foreseen(): Mark[] {
      const { foreseen, view } = editor.state();
      return foreseen === undefined ? [] : foreseenMarks(foreseen, view);
    },
    /** How the only chosen container lays out what lies in it. `canOrder` is whether it could. */
    ordering: (): { canOrder: boolean; now: Ordering | undefined } => {
      const [holder] = holding();
      return { canOrder: holder !== undefined, now: holder?.ordering };
    },
    /** From then on it does so by itself, after each edit. With nothing, everything stays where it is. */
    orderInside(change: Partial<Ordering> | undefined): void {
      const ids = holding().map(({ id }) => id);
      editor.edit((page) =>
        patched(page, ids, (thing): Thing => {
          if (thing.kind !== 'shape') return thing;
          const start: Ordering = thing.ordering ?? { by: 'down', ...LAYOUT_SPACE };
          return { ...thing, ordering: change && { ...start, ...change } };
        }),
      );
    },
    /** How many shapes would be lined up. */
    inRow: (): number => shapes().length,
    /** Whether the only chosen shape can be lined up with what it lies in. */
    hasFrame: (): boolean => frame() !== undefined,
    align(to: AlignTo): void {
      editor.edit((page) => aligned(page, boxes(true), to, frame()));
    },
    spread(axis: Axis): void {
      editor.edit((page) => spreadOut(page, boxes(true), axis));
    },
    /** The gaps between them along an axis. A long row would take longer to measure than the panel may take. */
    gaps: (axis: Axis): number[] | undefined =>
      shapes().length > MOST_MEASURED ? undefined : gapsIn(boxes(true), axis),
    space(axis: Axis, gap: number): void {
      editor.edit((page) => spaced(page, boxes(true), axis, gap), { group: `gap ${axis}` });
    },
    sameSize(axis: Axis): void {
      editor.edit((page) => sameSize(page, boxes(false), axis));
    },
    /** Two shapes change places by their middles; each keeps its size. */
    swapPlaces(): void {
      const [first, second, more] = boxes(false);
      if (first === undefined || second === undefined || more !== undefined) return;
      const swapped = new Map([
        [first[0], inPlaceOf(first[1], second[1])],
        [second[0], inPlaceOf(second[1], first[1])],
      ]);
      editor.edit((page) => placedAt(page, swapped));
    },
    group(): void {
      const made = grouped(editor.page(), editor.selection(), editor.layer());
      if (made !== undefined) editor.edit(() => made.page, { select: made.ids });
    },
    ungroup(): void {
      const made = ungrouped(editor.page(), editor.selection());
      if (made !== undefined) editor.edit(() => made.page, { select: made.ids });
    },
    hasGroup: (): boolean => editor.chosen().some(isGroup),
    /** What is locked cannot be chosen, so it is not chosen any more. */
    lock(): void {
      const ids = editor.selection();
      editor.edit((page) => withLock(page, ids, true), { select: [] });
    },
    unlockAll(): void {
      editor.edit((page) => withLock(page, lockedIn(page), false));
    },
    hasLocked: (): boolean => lockedIn(editor.page()).length > 0,
  };
}
