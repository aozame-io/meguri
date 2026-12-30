/** The marks of a thing as shapes of a PowerPoint file: each of its paths is one, which can be edited there. */
import { Color, sure } from '../brands';
import { boxAround, samePoint, type Box, type Point } from '../canvas/geometry';
import type { Mark } from '../canvas/marks';
import { gradientId } from '../draw/gradient';
import type { XmlElement } from '../file/xml';
import type { Look } from '../model';
import { mapped, type Path } from '../shapes/path';
import { ownForm, pathIn, placeAt } from './forms';
import { fillOf, lineOf, type Ended, type Painted } from './looks';
import { colorOf, filled, x } from './parts';
import type { Sheet } from './sheet';

/** A path with how it is drawn. */
export type Leaf = {
  readonly path: Path;
  readonly fill: Color | undefined;
  readonly fillAlpha: number;
  readonly stroke: Color | undefined;
  readonly strokeAlpha: number;
  readonly width: number;
  readonly dash: readonly number[];
  /** Its ends are round: a dot is a stroke of no length. */
  readonly isRound?: boolean;
};

const wordOf = (value: Mark['attrs'][string]): Color | undefined =>
  typeof value === 'string' && value !== 'none' && value !== 'transparent'
    ? sure(Color, value)
    : undefined;
const partOf = (value: Mark['attrs'][string]): number => (value === undefined ? 1 : Number(value));

/** A stroke of no length is a dot in a drawing, and nothing in PowerPoint. */
const withDots = (path: Path): Path =>
  path.map((move, i) => {
    const before = path[i - 1];
    const isDot =
      move.by === 'line' &&
      before !== undefined &&
      before.by !== 'close' &&
      samePoint(move.to, before.to);
    return isDot ? { ...move, to: { x: move.to.x + 0.1, y: move.to.y } } : move;
  });
/** The paths among the marks, from the back to the front. */
export function leavesOf(of: Mark): Leaf[] {
  const { tag, attrs, children } = of;
  if (tag === 'g' || tag === 'a')
    return children.flatMap((child) => (typeof child === 'string' ? [] : leavesOf(child)));
  if (tag !== 'path') return [];
  const [fill, stroke] = [wordOf(attrs['fill']), wordOf(attrs['stroke'])];
  const isRound = attrs['stroke-linecap'] === 'round';
  const path = withDots(pathIn(String(attrs['d'] ?? '')));
  if (path.length < 2 || (fill === undefined && stroke === undefined)) return [];
  const whole = partOf(attrs['opacity']);
  return [
    {
      path,
      fill,
      fillAlpha: whole * partOf(attrs['fill-opacity']),
      stroke,
      strokeAlpha: whole * partOf(attrs['stroke-opacity']),
      width: Number(attrs['stroke-width'] ?? 1),
      dash: String(attrs['stroke-dasharray'] ?? '')
        .split(' ')
        .flatMap((part) => (part === '' ? [] : [Number(part)])),
      isRound,
    },
  ];
}

/** Its fill: that of the look where it has it, with the color of the theme and with a gradient. */
export function leafFill(leaf: Leaf, look: Look, painted: Painted): XmlElement {
  const { fill, fillAlpha } = leaf;
  if (fill === undefined) return filled(undefined);
  const isOwn = fill === look.fill || fill === `url(#${gradientId(look)})`;
  if (isOwn && look.fill !== undefined) return fillOf(look, painted);
  // What makes a shape shine is lighter at its top
  if (fill.startsWith('url('))
    return x(
      'a:gradFill',
      { rotWithShape: true },
      x(
        'a:gsLst',
        {},
        x('a:gs', { pos: 0 }, colorOf('#ffffff', { alpha: 0.7 * look.opacity })),
        x('a:gs', { pos: 50_000 }, colorOf('#ffffff', { alpha: 0.1 * look.opacity })),
        x('a:gs', { pos: 50_000 }, colorOf('#ffffff', { alpha: 0 })),
        x('a:gs', { pos: 100_000 }, colorOf('#ffffff', { alpha: 0 })),
      ),
      x('a:lin', { ang: 5_400_000, scaled: false }),
    );
  return filled(colorOf(fill, { alpha: fillAlpha * look.opacity }));
}
export const leafLine = (leaf: Leaf, look: Look, painted: Painted & Ended): XmlElement =>
  lineOf(
    { stroke: leaf.stroke, strokeWidth: leaf.width, dash: leaf.dash, dashStays: true },
    { ...painted, alpha: leaf.strokeAlpha * look.opacity, isRound: leaf.isRound },
  );

/** What a shape is called in the file, and what a press on it does. */
export const named = (
  element: 'p:nvSpPr' | 'p:nvPicPr' | 'p:nvCxnSpPr' | 'p:nvGrpSpPr' | 'p:nvGraphicFramePr',
  { id, name, tells, link }: Named,
  own: XmlElement,
  extra?: XmlElement,
): XmlElement =>
  x(
    element,
    {},
    x('p:cNvPr', { id, name, descr: tells === '' ? undefined : tells }, link),
    own,
    x('p:nvPr', {}, extra),
  );
export type Named = {
  readonly id: number;
  readonly name: string;
  /** What it shows, for those who do not see it. */
  readonly tells?: string | undefined;
  readonly link?: XmlElement | undefined;
};

export const grouped = (called: Named, box: Box, children: readonly XmlElement[]): XmlElement =>
  x(
    'p:grpSp',
    {},
    named('p:nvGrpSpPr', called, x('p:cNvGrpSpPr')),
    x('p:grpSpPr', {}, withInner(placeAt('a:xfrm', box))),
    ...children,
  );
/** What lies in a group is counted from the same corner as the group itself. */
const withInner = (place: XmlElement): XmlElement => {
  const inner = place.children.flatMap((child) =>
    typeof child === 'string'
      ? []
      : [{ ...child, name: child.name === 'a:off' ? 'a:chOff' : 'a:chExt' }],
  );
  return { ...place, children: [...place.children, ...inner] };
};

const pointsOf = (path: Path): Point[] =>
  path.flatMap((move) =>
    move.by === 'close' ? [] : move.by === 'curve' ? [move.one, move.two, move.to] : [move.to],
  );
/** A path on the sheet as a shape of its own, as large as what it goes around. */
export function pathShape(
  sheet: Sheet,
  leaf: Leaf,
  look: Look,
  { called, ends, styled }: { called?: Named; ends?: Ended } & Pick<Painted, 'styled'>,
): XmlElement {
  const box = boxAround(pointsOf(leaf.path)) ?? { x: 0, y: 0, width: 0, height: 0 };
  const path = mapped(leaf.path, (point) => ({ x: point.x - box.x, y: point.y - box.y }));
  const painted = { theme: sheet.theme, styled };
  return x(
    'p:sp',
    {},
    named('p:nvSpPr', called ?? { id: sheet.nextId(), name: 'Path' }, x('p:cNvSpPr')),
    x(
      'p:spPr',
      {},
      placeAt('a:xfrm', box),
      ownForm(path, box, { isOpen: leaf.fill === undefined }),
      leafFill(leaf, look, painted),
      leafLine(leaf, look, { ...painted, ...ends }),
    ),
  );
}
