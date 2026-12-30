/** What of a drawing cannot be read, or not be told apart: texts and lines that lie on something else. */
import type { ThingId } from '../brands';
import { grow, holdsBox, overlaps, type Box } from '../canvas/geometry';
import { isLane, titleOf } from '../shapes/lanes';
import { around, textBox, type Placed } from '../shapes/place';
import { GIVE, goesOver, isStrange, standing } from './crossing';
import type { Laid, Scene } from './scene';
import { guessed } from './text';
import { lineTextBox, nameBeside, textInside } from './textBounds';
import { waysAlike } from './ways';

export type Fault = { readonly ids: readonly ThingId[]; readonly text: string };

/** Half of an arrowhead reaches as far to the side of its line, with what `goesOver` gives. */
const HEAD = 4;
/** So much of a line has to be seen with its arrowhead. */
const TIP = 7;

type Said = { readonly laid: Laid; readonly box: Box };
type Named = { readonly placed: Placed; readonly box: Box };

/**
 * All that is wrong with the texts on lines, the names beside shapes, and the lines themselves. `only` are the things
 * that it is asked about, with all that they lie on.
 */
export function faultsIn(scene: Scene, only?: ReadonlySet<ThingId>): Fault[] {
  const { family } = scene;
  const isAsked = (...ids: readonly ThingId[]): boolean =>
    only === undefined || ids.some((id) => only.has(id));
  const shapes = standing(scene.placed.values());
  const lines = [...scene.lines.values()];
  const holders = new Set(shapes.flatMap(({ shape }) => around(family, shape)));
  /** One that others lie in, or that is only an edge around them: its title is all that is in the way. */
  const isFrame = ({ shape }: Placed): boolean =>
    holders.has(shape) ||
    isLane(shape) ||
    shape.shape === 'group' ||
    shape.shape === 'umlLifeline' ||
    (shape.look.fill === undefined && shape.image === undefined);
  const said = lines.flatMap((laid): Said[] => {
    const box = lineTextBox(laid, guessed);
    return box === undefined ? [] : [{ laid, box }];
  });
  const names = shapes.flatMap((placed): Named[] => {
    const box = nameBeside(placed, guessed);
    return box === undefined ? [] : [{ placed, box: grow(box, -GIVE) }];
  });
  /** What a text must not lie on: the whole shape, and of a frame its title. */
  const solid = shapes.flatMap((placed): Named[] => {
    if (!isFrame(placed)) return [{ placed, box: placed.box }];
    if (placed.shape.text.length === 0) return [];
    const { width, height } = placed.box;
    const title = isLane(placed.shape)
      ? { ...textBox(placed), height: titleOf(width, height, placed.shape.params) }
      : textInside(placed, guessed);
    return title === undefined ? [] : [{ placed, box: title }];
  });

  const overShapes = lines.flatMap((laid) =>
    shapes.flatMap(({ shape, box }): Fault[] =>
      isAsked(laid.line.id, shape.id) &&
      isStrange(family, laid, shape) &&
      goesOver(laid.points, box)
        ? [{ ids: [laid.line.id, shape.id], text: 'the line goes over the shape' }]
        : [],
    ),
  );
  const ofLines = said.flatMap(({ laid, box }, i): Fault[] => {
    const { id } = laid.line;
    const onShapes = solid.flatMap(({ placed: { shape }, box: other }): Fault[] =>
      isAsked(id, shape.id) && overlaps(grow(other, -1), box)
        ? [{ ids: [id, shape.id], text: 'the text of the line lies on the shape' }]
        : [],
    );
    const onNames = names.flatMap(({ placed: { shape }, box: other }): Fault[] =>
      isAsked(id, shape.id) && overlaps(other, box)
        ? [{ ids: [id, shape.id], text: 'the text of the line lies on the name of the shape' }]
        : [],
    );
    const onTexts = said
      .slice(i + 1)
      .flatMap(({ laid: { line }, box: other }): Fault[] =>
        isAsked(id, line.id) && overlaps(other, box)
          ? [{ ids: [id, line.id], text: 'the texts of the lines lie on each other' }]
          : [],
      );
    const onLines = lines.flatMap(({ line, points }): Fault[] =>
      line.id !== id && isAsked(id, line.id) && goesOver(points, grow(box, HEAD))
        ? [{ ids: [id, line.id], text: 'the text of the first line lies on the other line' }]
        : [],
    );
    const { line, points } = laid;
    const tips = [
      line.start.head === 'none' ? undefined : points[0],
      line.end.head === 'none' ? undefined : points.at(-1),
    ].flatMap((point) => point ?? []);
    const isHidden =
      isAsked(id) && tips.some((tip) => overlaps(box, grow({ ...tip, width: 0, height: 0 }, TIP)));
    const onTip: Fault = { ids: [id], text: 'the text of the line hides its arrowhead' };
    return [onShapes, onNames, onTexts, onLines, isHidden ? [onTip] : []].flat();
  });
  const ofNames = names.flatMap(({ placed, box }, i): Fault[] => {
    const { id, parent } = placed.shape;
    const onNames = names
      .slice(i + 1)
      .flatMap(({ placed: { shape }, box: other }): Fault[] =>
        isAsked(id, shape.id) && overlaps(other, box)
          ? [{ ids: [id, shape.id], text: 'their names lie on each other' }]
          : [],
      );
    const outer = shapes.find(({ shape }) => shape.id === parent);
    const isOut = outer !== undefined && outer.shape.shape !== 'group' && !holdsBox(outer.box, box);
    const over: Fault[] =
      isOut && isAsked(id)
        ? [{ ids: [id, outer.shape.id], text: 'its name goes over the edge of what it lies in' }]
        : [];
    const own = new Set(around(family, placed.shape));
    const onShapes = shapes.flatMap(({ shape, box: other }): Fault[] =>
      shape.id !== id &&
      isAsked(id, shape.id) &&
      shape.shape !== 'group' &&
      !own.has(shape) &&
      !holdsBox(other, box) &&
      overlaps(other, box)
        ? [{ ids: [id, shape.id], text: 'the name of the first lies on the other' }]
        : [],
    );
    const underLines = lines.flatMap(({ line, points }): Fault[] => {
      if (!isAsked(id, line.id) || !goesOver(points, box)) return [];
      const isOwn = line.from.thing === id || line.to.thing === id;
      const text = isOwn
        ? 'the line leaves through the name of its own shape'
        : 'the line goes over the name of the shape';
      return [{ ids: [line.id, id], text }];
    });
    return [onNames, over, onShapes, underLines].flat();
  });
  return [...overShapes, ...ofLines, ...ofNames, ...waysAlike(lines, shapes, isAsked)];
}
