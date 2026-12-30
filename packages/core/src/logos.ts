/**
 * The pictures that a cloud gives out, in place of ours. The shapes of `.drawio` files only name them, such as
 * `mxgraph.aws4.lambda`. An icon set that has them says which names they have there; once it was read, they are drawn.
 * The shapes stay as they are, and so does the file.
 */
import type { Color } from './brands';
import { isOwnStroke } from './file/cloudNames';
import { shapeOf } from './file/names';
import { parseStyle } from './file/style';
import type { XmlElement } from './file/xml';
import type { SetPart } from './iconSet';
import type { Shape, Thing } from './model';
import type { Small } from './picture';

type Logo = { image: string; back: Color | undefined; colors: ReadonlySet<string> };
type Named = {
  /** What the picture is called in the file. */
  name: string;
  /** The form that the shape has in the file. */
  form: string;
  /** Whether it stands at the top of a frame, and where. */
  corner: Small['align'] | undefined;
};
type Known = { readonly byName: ReadonlyMap<string, readonly Logo[]> };

const NONE: Known = { byName: new Map() };
let known = NONE;
/** What was made with those that are known now. */
let made = new WeakMap<Shape, Shape>();
let pages = new WeakMap<readonly Thing[], readonly Thing[]>();

/** From now on the pictures of these parts are drawn, in every drawing of the page. */
export function knowLogos(parts: readonly SetPart[]): void {
  const byName = new Map(known.byName);
  parts.forEach((part) => {
    if (part.kind === 'plan' || part.image === undefined) return;
    const { image, inFiles } = part;
    const back = part.kind === 'icon' ? part.back : undefined;
    inFiles?.names.forEach((name) => {
      const logo = { image, back, colors: new Set(inFiles.colors) };
      const others = (byName.get(name) ?? []).filter((one) => one.image !== image);
      byName.set(name, [...others, logo]);
    });
  });
  known = { byName };
  made = new WeakMap();
  pages = new WeakMap();
}
/** Another object once there are others: for whoever keeps a drawing. */
export const logosNow = (): object => known;
/** None is known any more. */
export function forgetLogos(): void {
  known = NONE;
  made = new WeakMap();
  pages = new WeakMap();
}

const styleIn = ({ kept }: Thing): string => kept?.cell.attrs['style'] ?? '';
/** Whether one of them has a style with this in it, such as `mxgraph.aws4.`. */
export const isNamed = (things: readonly Thing[], start: string | undefined): boolean =>
  start !== undefined && things.some((thing) => styleIn(thing).includes(start));

const names = new WeakMap<XmlElement, Named>();
const CORNERS: Readonly<Record<string, Small['align']>> = { group: 'left', groupCenter: 'center' };
function namedIn(cell: XmlElement): Named {
  const before = names.get(cell);
  if (before !== undefined) return before;
  const style = parseStyle(cell.attrs['style'] ?? '');
  const shape = style.get('shape') ?? '';
  const corner = CORNERS[shape.slice(shape.lastIndexOf('.') + 1)];
  const name = style.get(corner === undefined ? 'resIcon' : 'grIcon') ?? shape;
  const now = { name, form: shapeOf(style), corner };
  names.set(cell, now);
  return now;
}

/** As large as the picture in the corner of a frame is there. */
const CORNER = 25;
/** Whether nothing is done to it that the picture would have to be changed for: whoever gives it out may not allow that. */
const isPlain = ({ look, flipX, flipY, image }: Shape): boolean =>
  image === undefined &&
  !flipX &&
  !flipY &&
  [look.sketch, look.paints, look.mix, look.fade, look.effects].every((one) => one === undefined);

function having(color = ''): (logo: Logo) => boolean {
  const wanted = color.toLowerCase();
  return ({ colors }) => colors.has(wanted);
}
function withLogo(shape: Shape): Shape {
  const { kept, look } = shape;
  if (kept === undefined || !isPlain(shape)) return shape;
  const { name, form, corner } = namedIn(kept.cell);
  if (shape.shape !== form) return shape;
  const logos = known.byName.get(name) ?? [];
  if (corner !== undefined) {
    const { image } = logos.find(having(look.stroke)) ?? {};
    const small = { width: CORNER, height: CORNER, align: corner, valign: 'top', room: 0 } as const;
    return image === undefined ? shape : { ...shape, image, small };
  }
  const logo = logos.find(having(look.fill));
  // Older drawings run from one color of the cloud into another
  const isOwnFill = look.gradient === undefined || logo?.colors.has(look.gradient.toLowerCase());
  if (logo === undefined || isOwnFill !== true || !isOwnStroke(look.stroke)) return shape;
  const { image, back } = logo;
  return {
    ...shape,
    shape: 'image',
    image,
    ...(back === undefined ? {} : { darks: { ...shape.darks, [back]: back } }),
    look: { ...look, fill: back, stroke: undefined, gradient: undefined, rounded: false },
  };
}

/** What is drawn for a shape: itself, or the logo that it names. */
export function logoed(shape: Shape): Shape {
  if (known === NONE) return shape;
  const now = made.get(shape) ?? withLogo(shape);
  made.set(shape, now);
  return now;
}
export function allLogoed(things: readonly Thing[]): readonly Thing[] {
  if (known === NONE) return things;
  const now =
    pages.get(things) ?? things.map((thing) => (thing.kind === 'shape' ? logoed(thing) : thing));
  pages.set(things, now);
  return now;
}

type Ruled = ReadonlyMap<string, { readonly ruled?: Thing | undefined }>;
/** Whether a rule of the page changes how it looks. A logo in its place is none. */
export function isByRule(scene: { placed: Ruled; lines: Ruled }, thing: Thing): boolean {
  const ruled = (scene.placed.get(thing.id) ?? scene.lines.get(thing.id))?.ruled ?? thing;
  return ruled !== thing && (thing.kind !== 'shape' || ruled !== logoed(thing));
}
