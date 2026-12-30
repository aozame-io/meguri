/**
 * What is seen through a shape that blurs or bends what lies behind it. A drawing has no way to ask what is there already,
 * so all of it is drawn once more within the form of the shape, over paper of its own: the same in a file and on the card.
 */
import type { ThingId } from '../brands';
import { add, boxAround, grow, minus, overlaps, type Box, type Point } from '../canvas/geometry';
import { mark, tidy, tidyPart, type Mark } from '../canvas/marks';
import { effectOf, strongest, type Effect } from '../effects';
import type { Page, Shape } from '../model';
import { canPaint } from '../paint';
import { pathText } from '../shapes/path';
import { asRuled, cornersOn, type Placed } from '../shapes/place';
import { framesOf, type Cutting } from './cutting';
import { darkOf, type Colors } from './dark';
import { placed as insetForm } from './effectMarks';
import { cutTo } from './pictureMarks';
import type { Scene } from './scene';
import { softened } from './softening';
import { shapePath, transformOf } from './thingMarks';

const throughOf = (shape: Shape): Effect | undefined =>
  canPaint(shape) ? (effectOf(shape.look, 'glass') ?? effectOf(shape.look, 'backdrop')) : undefined;
/** Whether something is seen through it in another way than it is. */
export const frosts = (shape: Shape): boolean =>
  shape.look.effects !== undefined && throughOf(shape) !== undefined;

const ZERO: Point = { x: 0, y: 0 };
const WHITE = '#ffffff';
function paperIn({ background = WHITE }: Pick<Page, 'background'>, colors: Colors): string {
  if (colors === 'light') return background;
  return colors === 'dark'
    ? darkOf(background)
    : `light-dark(${background}, ${darkOf(background)})`;
}

const bares = new WeakMap<Mark, Mark>();
/** Only what is seen of it: no pointer finds it, and nobody hears it twice. */
function bare(of: Mark): Mark {
  const known = bares.get(of);
  if (known !== undefined) return known;
  const {
    'data-thing': _,
    'pointer-events': _events,
    role: _role,
    'aria-label': _label,
    ...attrs
  } = of.attrs;
  const children = of.children.flatMap((child): (string | Mark)[] => {
    if (typeof child === 'string') return [child];
    return child.tag === 'title' ? [] : [bare(child)];
  });
  const isLink = of.tag === 'a';
  const made = mark(isLink ? 'g' : of.tag, isLink ? {} : attrs, children);
  bares.set(of, made);
  return made;
}

/** The rings in which glass bends more and more towards its edge. */
const RINGS = 12;
/** What is seen at the edge of glass that bends the most stands so much closer together. */
const CLOSER = 0.4;
const isBent = ({ as, bend = 0, depth = 0 }: Effect): boolean =>
  as === 'glass' && bend > 0 && depth > 0;

function bent(marks: Mark[], effect: Effect, at: Placed): Mark[] {
  const { bend = 0, depth = 0 } = effect;
  const { shape, box } = at;
  const form = shapePath(at);
  const name = `meguri-behind-${shape.id.replaceAll(/[^\w-]/gu, '_')}`;
  const middle = `${String(tidy(box.width / 2))} ${String(tidy(box.height / 2))}`;
  const far = `${String(tidy(-box.width / 2))} ${String(tidy(-box.height / 2))}`;
  const inside = Math.min(depth, box.width / 2, box.height / 2);
  const rings = Array.from({ length: RINGS + 1 }, (_, i) => {
    const part = i / RINGS;
    const by = String(tidyPart(1 - CLOSER * bend * (1 - part) ** 2));
    const seen = mark('use', {
      href: `#${name}`,
      transform: `translate(${middle}) scale(${by}) translate(${far})`,
    });
    return cutTo(insetForm(form, box, ZERO, inside * part), [seen]);
  });
  return [mark('defs', {}, [mark('g', { id: name }, marks)]), ...rings.flat()];
}

type Made = {
  readonly whole: Mark;
  readonly below: readonly Mark[];
  readonly shift: Point;
  readonly made: Mark;
};
const madeBefore = new WeakMap<Placed, Made>();

type Frosting = Pick<Scene, 'family' | 'placed' | 'order' | 'page'> & {
  readonly colors: Colors;
  readonly boundsOf: (id: ThingId) => Box | undefined;
  /** What is seen of the things below. Another shape of this kind among them is as it is without that. */
  readonly seenOf: (id: ThingId) => Mark | undefined;
};
/** Gives each mark what is seen through it. */
export function frosting(
  scene: Frosting,
  wholeOf: (id: ThingId) => Mark | undefined,
  how: Cutting = {},
): (id: ThingId) => Mark | undefined {
  const { order, placed, page, colors } = scene;
  return (id) => {
    const [whole, now] = [wholeOf(id), placed.get(id)];
    if (whole === undefined || now === undefined || !frosts(now.shape)) return whole;
    const at = asRuled(now);
    const { box } = at;
    const effect = throughOf(at.shape);
    if (effect === undefined) return whole;
    const { shiftOf } = how;
    // The shape is moved with its frames later on, and what lies below it has been moved already
    const shift =
      shiftOf === undefined
        ? ZERO
        : framesOf(scene, id, how).reduce(
            (sum, { shape }) => add(sum, shiftOf(shape.id, id)),
            ZERO,
          );
    const soft = strongest(effect);
    const wider = isBent(effect) ? Math.max(box.width, box.height) * CLOSER : 0;
    const room = soft * 2 + wider;
    const around = boxAround(cornersOn(now));
    const reach = around && grow(around, room);
    const index = order.findIndex((thing) => thing.id === id);
    const below = order.slice(0, index).flatMap((thing) => {
      const own = shiftOf === undefined ? scene.boundsOf(thing.id) : reach;
      if (own === undefined || reach === undefined || !overlaps(grow(own, 20), reach)) return [];
      const seen = scene.seenOf(thing.id);
      return seen === undefined ? [] : [bare(seen)];
    });
    const before = madeBefore.get(now);
    if (
      before?.whole === whole &&
      before.shift.x === shift.x &&
      before.shift.y === shift.y &&
      before.below.length === below.length &&
      before.below.every((one, i) => one === below[i])
    )
      return before.made;
    const middle = `${String(tidy(box.width / 2))} ${String(tidy(box.height / 2))}`;
    const corner = minus(minus(ZERO, box), shift);
    const back = `rotate(${String(tidy(-at.rotation))} ${middle}) translate(${String(tidy(corner.x))} ${String(tidy(corner.y))})`;
    const d = pathText(shapePath(at));
    const all = softened([mark('g', { transform: back }, below)], effect, { size: box, room, id });
    const through = mark(
      'g',
      { transform: transformOf(at), 'pointer-events': 'none' },
      cutTo(d, [
        mark('path', { d, fill: paperIn(page, colors) }),
        ...(isBent(effect) ? bent(all, effect, at) : all),
      ]),
    );
    const { style } = whole.attrs;
    // What the shape mixes with is what is seen through it
    const made = mark(
      'g',
      style === undefined ? {} : { style: 'isolation:isolate' },
      [through, whole],
      id,
    );
    madeBefore.set(now, { whole, below, shift, made });
    return made;
  };
}
