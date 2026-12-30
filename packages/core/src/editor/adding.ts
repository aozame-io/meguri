/** Where something new goes: into what is chosen, beside what is there, or to the middle of what is seen. */
import { NO_THING, type ThingId } from '../brands';
import { add, middle, minus, type Box, type Point } from '../canvas/geometry';
import { guessed } from '../draw/text';
import { textAround } from '../draw/textMarks';
import type { Page, Shape, Thing } from '../model';
import { around, isLocked, type Placed } from '../shapes/place';
import { containing, rehomed, takesIn } from './containers';
import { copyOf, noteCopies, stepOfCopies, topmost } from './copies';
import { gridOf } from './drags';
import type { Editor } from './editor';
import { moved } from './edits';
import { asideOf, framesIn, isFrame, namedApart } from './frames';
import { framedChosen } from './framing';
import { APART, freeFrom } from './growing';
import { SECTION_ROOM } from './newShapes';
import { sectionAt, withRoom } from './sections';
import { filledAlone } from './slideRoom';
import type { Stamp } from './softening';
import { behindInStack } from './stacks';

type Copies = { readonly page: Page; readonly ids: readonly ThingId[] };
export type AddingOptions = {
  /** The page with something new on it, with its middle at the point. */
  withNew: (what: Stamp, point: Point, home: Placed | undefined) => Copies;
  put: (made: Copies) => void;
  /** Puts something there, into the container that it is let go over. */
  add: (what: Stamp, point: Point) => void;
  /** Moves the sheet as far as is needed to see what is chosen. */
  show: () => void;
  /** Shows the whole page when some of these are out of sight, or in any case. */
  bring: (ids: readonly ThingId[], isAnyway?: boolean) => void;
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
      one.kind === 'shape' &&
      one.container &&
      !one.collapsed &&
      without?.has(one.id) !== true &&
      takesIn(family, one, without ?? []),
  );
  return home === undefined || isLocked(family, home) ? undefined : placed.get(home.id);
}

/** Where nothing is free, no two lie on just the same place. */
function asideFrom(box: Box, others: readonly Box[]): Box {
  const isTaken = others.some((one) => Math.abs(one.x - box.x) < 1 && Math.abs(one.y - box.y) < 1);
  return isTaken ? asideFrom({ ...box, x: box.x + APART, y: box.y + APART }, others) : box;
}
/** The first free place for a box from there on: beside what is there, and then in the rows below, as far as is seen. */
function freeIn(sight: Box, box: Box, others: readonly Box[]): Box | undefined {
  const count = Math.max(1, Math.floor((sight.y + sight.height - box.y) / (box.height + APART)));
  return Array.from({ length: count }, (_, row) =>
    freeFrom({ ...box, y: box.y + row * (box.height + APART) }, others, true),
  ).find(({ x, width }) => x + width <= sight.x + sight.width);
}

/** With the name that stands beside it, as below an icon: that is wider than the icon, and would lie on the next one. */
function withName(box: Box, { text, textLook }: Pick<Shape, 'text' | 'textLook'>): Box {
  const { beside, unseen } = textLook;
  if (text.length === 0 || unseen === true || (beside.x === 0 && beside.y === 0)) return box;
  const name = textAround(text, textLook, box, guessed);
  const [x, y] = [Math.min(box.x, name.x), Math.min(box.y, name.y)];
  const right = Math.max(box.x + box.width, name.x + name.width);
  const bottom = Math.max(box.y + box.height, name.y + name.height);
  return { x, y, width: right - x, height: bottom - y };
}

/** A screen may be as high as all that is seen: then the whole page shows, with room around it. */
const isLarge = (box: Box | undefined, seen: Box): boolean =>
  box !== undefined && Math.max(box.width / seen.width, box.height / seen.height) > 0.9;

const isSection = ([first]: readonly Thing[]): boolean =>
  first?.kind === 'shape' && first.section === true;
/** How far the first screen of a section goes to its corner. On the sheet it stays in the middle. */
const firstIn = (box: Box | undefined, section: Box | undefined): Point =>
  box === undefined || section === undefined
    ? { x: 0, y: 0 }
    : minus(add(section, { x: SECTION_ROOM.side, y: SECTION_ROOM.top }), box);
const intoSection = (page: Page, ids: readonly ThingId[], section: string | undefined): Page =>
  section === undefined ? page : withRoom(rehomed(page, ids, section), section, ids);

export function addingCommands(editor: Editor, options: AddingOptions) {
  const { withNew, put, show, bring, sight } = options;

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
    const seen = sight();
    const start = home === undefined ? middle(seen) : middleSeen(home.box, seen);
    const made = withNew(what, start, home);
    const full = home === undefined ? filledAlone(made.page, made.ids, editor.measure) : undefined;
    if (full !== undefined) {
      put({ page: full, ids: made.ids });
      return;
    }
    const [id, second] = made.ids;
    const only = second === undefined ? made.page.things.find((one) => one.id === id) : undefined;
    const bare = editor.boundsIn(made.page, made.ids);
    const box = bare && (only?.kind === 'shape' ? withName(bare, only) : bare);
    const others = [...editor.scene().placed.values()].flatMap((one) =>
      one.shape.container || one.shape.shape === 'group' ? [] : [withName(one.box, one.shape)],
    );
    const free = box && (freeIn(seen, box, others) ?? asideFrom(box, others));
    const point = box && free ? add(start, minus(free, box)) : start;
    if (home === undefined) options.add(what, point);
    else put(withNew(what, point, home));
    if (isLarge(box, seen)) bring(editor.selection(), true);
    else show();
  };

  return {
    addToMiddle,
    /** A frame from a list: around the chosen shapes, or else as everything else. */
    addFrame(things: readonly Thing[]): void {
      const [frame] = things;
      if (frame?.kind === 'shape' && framedChosen(editor, frame)) show();
      else addToMiddle(things);
    },
    /** Things from elsewhere, there or as those from a list. */
    stamp(things: readonly Thing[], point?: Point): void {
      if (point === undefined) {
        addToMiddle(things);
        return;
      }
      options.add(things, point);
      show();
    },
    /** A new screen, on the right of the others: of those in the section where something is chosen, or of all. */
    addScreen(things: readonly Thing[]): void {
      const made = withNew(things, middle(sight()), undefined);
      const scene = editor.scene();
      const [chosen] = editor.selection();
      const home = isSection(things) ? undefined : sectionAt(editor.page(), chosen)?.id;
      const [box, last] = [editor.boundsIn(made.page, made.ids), framesIn(scene, home).at(-1)];
      const by =
        box === undefined || last === undefined
          ? firstIn(box, scene.placed.get(home ?? NO_THING)?.box)
          : asideOf(scene, last, box, gridOf(editor.page()));
      const named = namedApart(moved(made.page, made.ids, by), made.ids);
      put({ page: intoSection(named, made.ids, home), ids: made.ids });
      bring(made.ids, isLarge(box, sight()));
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
          : (stepOfCopies(editor, tops) ?? { x: gridSize, y: gridSize });
      const { now } = containing(editor).homes();
      const copy = copyOf(page, chosen, by, editor.layer());
      if (copy.ids.length === 0) return;
      const next = now === undefined ? copy.page : rehomed(copy.page, copy.ids, now);
      const wide = now === undefined ? next : intoSection(next, copy.ids, sectionAt(next, now)?.id);
      const named = isAside ? namedApart(wide, copy.ids) : wide;
      editor.edit(() => behindInStack(named, chosen, copy.ids), { select: copy.ids });
      noteCopies(editor, tops, copy.ids);
      if (isAside) bring(copy.ids);
      else show();
    },
  };
}
