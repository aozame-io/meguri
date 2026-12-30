/**
 * A drawing as a prototype: which screens it has and which leads to which. A line between two of them is a move. One
 * that begins at a shape on a screen begins at that place of it: a press there goes on.
 */
import { NO_THING, type ThingId } from '../brands';
import { holdsBox, minus, type Box } from '../canvas/geometry';
import { framesOf } from '../draw/cutting';
import { boundsOf, seenBounds, type Scene } from '../draw/scene';
import { isFrame } from '../editor/frames';
import { screenOf } from '../editor/screens';
import { plain, type Arrow, type Line, type Shape } from '../model';
import { turnedAround, type Passage } from '../passage';
import { isLane } from '../shapes/lanes';
import { around } from '../shapes/place';
import type { Check, Trigger } from '../trigger';
import { scenariosAt } from './scenarios';

export type Move = {
  /** The id of the line. */
  readonly line: string;
  /** What the line says, or else the shape that is pressed, or else the name of where it leads. */
  readonly label: string;
  /** The id of the shape that it leads to: another screen, or a place on the same one that comes into sight. */
  readonly to: ThingId;
  /** The id of the shape that it begins at: the screen itself, or one that stands on it. */
  readonly at: ThingId;
  /**
   * Where on the screen it begins, from the corner of it. `undefined` for the screen as a whole, and for what no hand
   * begins at a place: a key, and waiting.
   */
  readonly place: Box | undefined;
  /** How that screen comes. `undefined` for at once. */
  readonly passage?: Passage | undefined;
  /** The screens of the section that it leads to: the one that was seen last there comes, or else `to`. */
  readonly among?: readonly ThingId[] | undefined;
  /** What begins it. `undefined` for a press. */
  readonly trigger?: Trigger | undefined;
  /** What a style has to be for it. */
  readonly when?: Check | undefined;
};

const area = ({ width, height }: Box): number => width * height;

/** The shape that is the whole screen for this one: what it stands on, or itself. */
function wholeOf(scene: Scene, id: ThingId): ThingId | undefined {
  const own = scene.placed.get(id);
  if (own === undefined) return undefined;
  if (screenOf(own.shape) !== undefined) return id;
  // A picture that is larger than its screen, and cut off by that, is on it all the same
  const box = seenBounds(scene, id);
  if (box === undefined) return wholeOf(scene, framesOf(scene, id)[0]?.shape.id ?? NO_THING);
  const under = scene.order.flatMap((thing): { shape: Shape; bounds: Box }[] => {
    const bounds = thing.kind === 'shape' ? seenBounds(scene, thing.id) : undefined;
    return thing.kind === 'shape' &&
      bounds !== undefined &&
      thing.id !== id &&
      !isLane(thing) &&
      thing.section !== true
      ? [{ shape: thing, bounds }]
      : [];
  });
  const homes = new Set(around(scene.family, own.shape).map((home) => home.id));
  const holding = under
    .filter(
      ({ shape, bounds }) =>
        (area(bounds) > area(box) || (shape.clips === true && homes.has(shape.id))) &&
        holdsBox(bounds, box),
    )
    // Of two that are as large, the one behind goes around the other
    .toReversed()
    .toSorted((a, b) => area(a.bounds) - area(b.bounds));
  const screen = holding.find(({ shape }) => screenOf(shape) !== undefined);
  if (screen !== undefined) return screen.shape.id;
  // One that is only drawn may have parts in parts. What goes around whole screens is none itself
  const drawn = holding.findLast(
    ({ bounds }) =>
      !under.some(
        ({ shape, bounds: other }) => screenOf(shape) !== undefined && holdsBox(bounds, other),
      ),
  );
  return drawn?.shape.id ?? id;
}

/** Whether both are on the same screen. */
export const isOneScreen = (scene: Scene, a: ThingId, b: ThingId): boolean =>
  wholeOf(scene, a) === wholeOf(scene, b);
/** Whether a shape is a screen itself, and not something on one. */
export const isWholeScreen = (scene: Scene, id: ThingId): boolean =>
  wholeOf(scene, id) === id && isOnScreen(scene, id);
/** Whether a shape is a screen that is only drawn, or stands on some screen. */
export function isOnScreen(scene: Scene, id: ThingId): boolean {
  const shape = scene.placed.get(id)?.shape;
  return (
    wholeOf(scene, id) !== id ||
    (shape !== undefined && screenOf(shape) !== undefined) ||
    isFrame(scene.family, shape)
  );
}

/** The screens of a page that a reader can begin with, in the order of the drawing. */
export const startsOn = (scene: Scene): { readonly id: string; readonly name: string }[] =>
  scene.order.flatMap((thing) =>
    thing.kind === 'shape' && thing.starts === true && wholeOf(scene, thing.id) === thing.id
      ? [{ id: thing.id, name: nameOf(scene, thing.id) }]
      : [],
  );
export const nameOf = (scene: Scene, id: ThingId): string => {
  const shape = scene.placed.get(id)?.shape;
  if (shape === undefined) return '';
  return shape.name ?? (plain(shape.text).trim() || (screenOf(shape) ?? ''));
};

/** Whether it begins without a place that is pressed. */
const isElsewhere = (trigger: Trigger | undefined): boolean =>
  trigger?.on === 'key' || trigger?.on === 'wait';
const hasHead = ({ head }: Arrow): boolean => head !== 'none' && head !== '';

export type Prototype = {
  /** The moves that begin at the screen, in the order of the drawing. */
  readonly from: (id: ThingId) => readonly Move[];
  /** Where to begin: at the screen of that shape, or else at the first one that no move leads to. */
  readonly start: (id?: ThingId) => ThingId | undefined;
  /** The ids of the shapes and lines that are seen with the screen, without itself. */
  readonly inside: (id: ThingId) => readonly ThingId[];
};

/**
 * `scenario`: the id of the only one whose screens and moves count. `living`: the ids of shapes that something can be
 * done with, so that what they stand on is a screen, though nothing leads there.
 */
export function prototypeOf(
  scene: Scene,
  scenario?: string,
  living: readonly ThingId[] = [],
): Prototype {
  const passes = (id: ThingId | undefined): boolean => {
    const shape = scene.placed.get(id ?? NO_THING)?.shape;
    return (
      scenario === undefined ||
      (shape !== undefined && scenariosAt(shape)?.includes(scenario) === true)
    );
  };
  const wholes = new Map<ThingId, ThingId | undefined>();
  const whole = (id: ThingId | undefined): ThingId | undefined => {
    if (id === undefined) return undefined;
    if (!wholes.has(id)) wholes.set(id, wholeOf(scene, id));
    return wholes.get(id);
  };
  /** The screens in a section, those first that a reader can begin with. `undefined` for anything else. */
  const screensIn = (id: ThingId | undefined): ThingId[] | undefined =>
    scene.placed.get(id ?? NO_THING)?.shape.section === true
      ? scene.order
          .flatMap((thing) =>
            isFrame(scene.family, thing) &&
            around(scene.family, thing).some((home) => home.id === id)
              ? [thing]
              : [],
          )
          .toSorted((a, b) => Number(b.starts === true) - Number(a.starts === true))
          .map((frame) => frame.id)
      : undefined;
  /** The screen that is meant with a shape. */
  const entryOf = (id: ThingId | undefined): ThingId | undefined => screensIn(id)?.[0] ?? whole(id);
  const moves = new Map<string, Move[]>();
  const reached = new Set<string>();
  const add = (
    { id: line, passage: wanted, trigger, when }: Pick<Line, 'id' | 'passage' | 'trigger' | 'when'>,
    label: string,
    [begin, end]: readonly [ThingId, ThingId],
  ): void => {
    const among = screensIn(end);
    const [from, to] = [whole(begin), among === undefined ? whole(end) : among[0]];
    // A section is no screen that something could begin at
    if (from === undefined || to === undefined || screensIn(from) !== undefined) return;
    if (among?.includes(from) === true) return;
    // Only a line that says so leads to another place of the same screen, and only that can be scrolled to
    const [scrolls, isHere] = [wanted?.as === 'scroll', from === to];
    if (isHere && !scrolls) return;
    const passage = scrolls && !isHere ? undefined : wanted;
    const [box, outer] = [boundsOf(scene, begin), boundsOf(scene, from)];
    const place =
      isElsewhere(trigger) || begin === from || box === undefined || outer === undefined
        ? undefined
        : { ...minus(box, outer), width: box.width, height: box.height };
    const pressed = begin === from ? '' : plain(scene.placed.get(begin)?.shape.text ?? []);
    moves.set(from, [
      ...(moves.get(from) ?? []),
      {
        line,
        label: label || pressed.trim() || nameOf(scene, isHere || among !== undefined ? end : to),
        to: isHere ? end : to,
        at: begin,
        place,
        ...(among === undefined ? {} : { among }),
        ...(passage === undefined ? {} : { passage }),
        ...(trigger === undefined ? {} : { trigger }),
        ...(when === undefined ? {} : { when }),
      },
    ]);
    if (!isHere)
      (among ?? [to]).forEach((one) => {
        reached.add(one);
      });
  };
  scene.order.forEach(({ id }) => {
    const line = scene.lines.get(id)?.line;
    const [from, to] = [line?.from.thing, line?.to.thing];
    if (line === undefined || from === undefined || to === undefined) return;
    // One that says nothing of scenarios goes with the screens at its ends
    const own = scenario === undefined ? undefined : scenariosAt(line)?.includes(scenario);
    if (!(own ?? (passes(entryOf(from)) && passes(entryOf(to))))) return;
    const label = plain(line.text).trim();
    const [isBack, isOn] = [hasHead(line.start), hasHead(line.end)];
    if (isOn || !isBack) add(line, label, [from, to]);
    if (isBack) add({ ...line, passage: turnedAround(line.passage) }, label, [to, from]);
  });
  const isOn = (id: ThingId): boolean => passes(id) || moves.has(id) || reached.has(id);
  // One that stands alone is a component beside the screens
  const lively = living
    .map((id) => ({ id: whole(id) ?? id, isAlone: whole(id) === id }))
    .toSorted((a, b) => Number(a.isAlone) - Number(b.isAlone));
  return {
    from: (id) => moves.get(id) ?? [],
    start(id) {
      const wanted = entryOf(id);
      if (wanted !== undefined && isOn(wanted)) return wanted;
      const shapes = scene.order.flatMap((thing) =>
        thing.kind === 'shape' && isOn(thing.id) ? [thing] : [],
      );
      const [first] = [
        ...shapes.filter((shape) => shape.starts === true),
        ...shapes.filter((shape) => moves.has(shape.id) && !reached.has(shape.id)),
        ...shapes.filter((shape) => screenOf(shape) !== undefined),
        ...shapes.filter((shape) => moves.has(shape.id)),
      ];
      // With no line yet, the first frame is what there is to see
      const frame = shapes.find((shape) => isFrame(scene.family, shape));
      return (first ?? lively.find(({ id: one }) => isOn(one)) ?? frame)?.id;
    },
    inside: (id) =>
      scene.order.flatMap((thing) => {
        if (thing.id === id) return [];
        const isIn =
          thing.kind === 'line'
            ? whole(thing.from.thing) === id && whole(thing.to.thing) === id
            : thing.kind === 'shape' && whole(thing.id) === id;
        return isIn ? [thing.id] : [];
      }),
  };
}
