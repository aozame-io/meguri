/** Where something new goes: into what is chosen, beside what is there, or to the middle of what is seen. */
import { middle, type Box, type Point } from '../canvas/geometry';
import type { Page, Thing } from '../model';
import { around, isLocked, type Placed } from '../shapes/place';
import type { Stamp } from './commands';
import { containing, rehomed } from './containers';
import { copyOf, topmost } from './copies';
import { boxAt, gridOf, onGridBy } from './drags';
import type { Editor } from './editor';
import { moved } from './edits';
import { asideOf, framesIn, isFrame, namedApart } from './frames';
import { sizeOf } from './newShapes';
import { behindInStack } from './stacks';

type Copies = { readonly page: Page; readonly ids: readonly string[] };
export type AddingOptions = {
  /** The page with something new on it, with its middle at the point. */
  withNew: (what: Stamp, point: Point, home: Placed | undefined) => Copies;
  put: (made: Copies) => void;
  /** Puts something there, into the container that it is let go over. */
  add: (what: Stamp, point: Point) => void;
  /** Moves the sheet as far as is needed to see what is chosen. */
  show: () => void;
  /** Shows the whole page when some of these are out of sight. */
  bring: (ids: readonly string[]) => void;
  /** The part of the sheet that is seen. */
  sight: () => Box;
};

/** The middle of the part that is seen, or of the whole when nothing of it is. */
export function middleSeen(box: Box, sight: Box): Point {
  const [x, y] = [Math.max(box.x, sight.x), Math.max(box.y, sight.y)];
  const width = Math.min(box.x + box.width, sight.x + sight.width) - x;
  const height = Math.min(box.y + box.height, sight.y + sight.height) - y;
  return middle(width > 0 && height > 0 ? { x, y, width, height } : box);
}

/** The container that is chosen, or else the one that the chosen thing lies in; what is `without` is no such container. */
export function chosenHome(editor: Editor, without?: ReadonlySet<string>): Placed | undefined {
  const { family, placed } = editor.scene();
  const [id = ''] = topmost(editor.page(), editor.selection());
  const thing = family.byId.get(id);
  if (thing === undefined) return undefined;
  const home = [thing, ...around(family, thing)].find(
    (one) =>
      one.kind === 'shape' && one.container && !one.collapsed && without?.has(one.id) !== true,
  );
  return home === undefined || isLocked(family, home) ? undefined : placed.get(home.id);
}

/** Where what is only one shape would lie, with its middle at the point. */
function placeAlone(page: Page, what: Stamp, point: Point): Box | undefined {
  if (typeof what === 'string') return boxAt(page, point, sizeOf(what));
  const [only, second] = what;
  if (only?.kind !== 'shape' || second !== undefined) return undefined;
  const by = onGridBy(page, point, middle(only.box));
  return { ...only.box, x: only.box.x + by.x, y: only.box.y + by.y };
}

export function addingCommands(editor: Editor, options: AddingOptions) {
  const { withNew, put, add, show, bring, sight } = options;

  /** Something from a list, by a press: into the chosen container, or to the middle of what is seen. */
  const addToMiddle = (what: Stamp): void => {
    const home = chosenHome(editor);
    if (home?.shape.stack !== undefined) {
      // Far below and to the right of all that is in it: it comes last
      const { x, y, width, height } = home.box;
      put(withNew(what, { x: x + 2 * width, y: y + 2 * height }, home));
      show();
      return;
    }
    let { x, y } = home === undefined ? middle(sight()) : middleSeen(home.box, sight());
    const page = editor.page();
    const placed = [...editor.scene().placed.values()];
    const isTaken = (): boolean => {
      const at = placeAlone(page, what, { x, y });
      if (at === undefined) return false;
      return placed.some(({ box }) => Math.abs(box.x - at.x) < 1 && Math.abs(box.y - at.y) < 1);
    };
    // oxlint-disable-next-line no-restricted-syntax -- goes on until a place is free
    while (isTaken()) {
      x += 20;
      y += 20;
    }
    if (home === undefined) add(what, { x, y });
    else put(withNew(what, { x, y }, home));
    show();
  };

  return {
    addToMiddle,
    /** Things from elsewhere, there or as those from a list. */
    stamp(things: readonly Thing[], point?: Point): void {
      if (point === undefined) {
        addToMiddle(things);
        return;
      }
      add(things, point);
      show();
    },
    /** A new screen, on the right of the others. */
    addScreen(things: readonly Thing[]): void {
      const made = withNew(things, middle(sight()), undefined);
      const scene = editor.scene();
      const [box, last] = [editor.boundsIn(made.page, made.ids), framesIn(scene).at(-1)];
      const by =
        box === undefined || last === undefined
          ? { x: 0, y: 0 }
          : asideOf(scene, last, box, gridOf(editor.page()));
      put({ page: namedApart(moved(made.page, made.ids, by), made.ids), ids: made.ids });
      bring(made.ids);
    },
    duplicate(): void {
      const page = editor.page();
      const { gridSize } = page;
      const scene = editor.scene();
      const chosen = editor.selection();
      const tops = topmost(page, chosen);
      const box = editor.bounds(tops);
      const isAside =
        tops.length > 0 && tops.every((id) => isFrame(scene.family, scene.family.byId.get(id)));
      // A screen on top of another one would hide it
      const by =
        isAside && box !== undefined
          ? asideOf(scene, box, box, gridOf(page))
          : { x: gridSize, y: gridSize };
      const { now } = containing(editor).homes();
      const copy = copyOf(page, chosen, by, editor.layer());
      if (copy.ids.length === 0) return;
      const next = now === undefined ? copy.page : rehomed(copy.page, copy.ids, now);
      const named = isAside ? namedApart(next, copy.ids) : next;
      editor.edit(() => behindInStack(named, chosen, copy.ids), { select: copy.ids });
      if (isAside) bring(copy.ids);
    },
  };
}
