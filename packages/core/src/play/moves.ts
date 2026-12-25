/**
 * A drawing as a prototype: which screens it has and which leads to which. A line between two of them is a move. One
 * that begins at a shape on a screen begins at that place of it: a press there goes on.
 */
import { holdsBox, minus, type Box } from '../canvas/geometry';
import { framesOf } from '../draw/cutting';
import { boundsOf, seenBounds, type Scene } from '../draw/scene';
import { screenOf } from '../editor/screens';
import { plain, type Arrow, type Line, type Shape } from '../model';
import { turnedAround, type Passage } from '../passage';
import { isLane } from '../shapes/lanes';
import { around } from '../shapes/place';
import { scenariosAt } from './scenarios';

export type Move = {
  /** The id of the line. */
  readonly line: string;
  /** What the line says, or else the shape that is pressed, or else the name of where it leads. */
  readonly label: string;
  /** The id of the shape that it leads to. */
  readonly to: string;
  /** The id of the shape that it begins at: the screen itself, or one that stands on it. */
  readonly at: string;
  /** Where on the screen it begins, from the corner of it. `undefined` for the screen as a whole. */
  readonly place: Box | undefined;
  /** How that screen comes. `undefined` for at once. */
  readonly passage?: Passage | undefined;
};

const area = ({ width, height }: Box): number => width * height;

/** The shape that is the whole screen for this one: what it stands on, or itself. */
function wholeOf(scene: Scene, id: string): string | undefined {
  const own = scene.placed.get(id);
  if (own === undefined) return undefined;
  if (screenOf(own.shape) !== undefined) return id;
  // A picture that is larger than its screen, and cut off by that, is on it all the same
  const box = seenBounds(scene, id);
  if (box === undefined) return wholeOf(scene, framesOf(scene, id)[0]?.shape.id ?? '');
  const under = scene.order.flatMap((thing): { shape: Shape; bounds: Box }[] => {
    const bounds = thing.kind === 'shape' ? seenBounds(scene, thing.id) : undefined;
    return thing.kind === 'shape' && bounds !== undefined && thing.id !== id && !isLane(thing)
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

export const nameOf = (scene: Scene, id: string): string => {
  const shape = scene.placed.get(id)?.shape;
  if (shape === undefined) return '';
  return shape.name ?? (plain(shape.text).trim() || (screenOf(shape) ?? ''));
};

const hasHead = ({ head }: Arrow): boolean => head !== 'none' && head !== '';

export type Prototype = {
  /** The moves that begin at the screen, in the order of the drawing. */
  readonly from: (id: string) => readonly Move[];
  /** Where to begin: at the screen of that shape, or else at the first one that no move leads to. */
  readonly start: (id?: string) => string | undefined;
  /** The ids of the shapes and lines that are seen with the screen, without itself. */
  readonly inside: (id: string) => readonly string[];
};

/**
 * `scenario`: the id of the only one whose screens and moves count. `living`: the ids of shapes that something can be
 * done with, so that what they stand on is a screen, though nothing leads there.
 */
export function prototypeOf(
  scene: Scene,
  scenario?: string,
  living: readonly string[] = [],
): Prototype {
  const passes = (id: string | undefined): boolean => {
    const shape = scene.placed.get(id ?? '')?.shape;
    return (
      scenario === undefined ||
      (shape !== undefined && scenariosAt(shape)?.includes(scenario) === true)
    );
  };
  const wholes = new Map<string, string | undefined>();
  const whole = (id: string | undefined): string | undefined => {
    if (id === undefined) return undefined;
    if (!wholes.has(id)) wholes.set(id, wholeOf(scene, id));
    return wholes.get(id);
  };
  const moves = new Map<string, Move[]>();
  const reached = new Set<string>();
  const add = (
    { id: line, passage }: Pick<Line, 'id' | 'passage'>,
    label: string,
    [begin, end]: readonly [string, string],
  ): void => {
    const [from, to] = [whole(begin), whole(end)];
    if (from === undefined || to === undefined || from === to) return;
    const [box, outer] = [boundsOf(scene, begin), boundsOf(scene, from)];
    const place =
      begin === from || box === undefined || outer === undefined
        ? undefined
        : { ...minus(box, outer), width: box.width, height: box.height };
    const pressed = place === undefined ? '' : plain(scene.placed.get(begin)?.shape.text ?? []);
    moves.set(from, [
      ...(moves.get(from) ?? []),
      {
        line,
        label: label || pressed.trim() || nameOf(scene, to),
        to,
        at: begin,
        place,
        ...(passage === undefined ? {} : { passage }),
      },
    ]);
    reached.add(to);
  };
  for (const { id } of scene.order) {
    const line = scene.lines.get(id)?.line;
    const [from, to] = [line?.from.thing, line?.to.thing];
    if (line === undefined || from === undefined || to === undefined) continue;
    // One that says nothing of scenarios goes with the screens at its ends
    const own = scenario === undefined ? undefined : scenariosAt(line)?.includes(scenario);
    if (!(own ?? (passes(whole(from)) && passes(whole(to))))) continue;
    const label = plain(line.text).trim();
    const [isBack, isOn] = [hasHead(line.start), hasHead(line.end)];
    if (isOn || !isBack) add(line, label, [from, to]);
    if (isBack) add({ id, passage: turnedAround(line.passage) }, label, [to, from]);
  }
  const isOn = (id: string): boolean => passes(id) || moves.has(id) || reached.has(id);
  // One that stands alone is a component beside the screens
  const lively = living
    .map((id) => ({ id: whole(id) ?? id, isAlone: whole(id) === id }))
    .toSorted((a, b) => Number(a.isAlone) - Number(b.isAlone));
  return {
    from: (id) => moves.get(id) ?? [],
    start(id) {
      const wanted = whole(id);
      if (wanted !== undefined && isOn(wanted)) return wanted;
      const shapes = scene.order.flatMap((thing) =>
        thing.kind === 'shape' && isOn(thing.id) ? [thing] : [],
      );
      const [first] = [
        ...shapes.filter((shape) => moves.has(shape.id) && !reached.has(shape.id)),
        ...shapes.filter((shape) => screenOf(shape) !== undefined),
        ...shapes.filter((shape) => moves.has(shape.id)),
      ];
      return first?.id ?? lively.find(({ id: one }) => isOn(one))?.id;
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
