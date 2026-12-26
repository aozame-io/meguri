/** The pictures in shapes, for a PowerPoint file: as they are where it can show them, else drawn anew. */
import { middle, turned, type Box } from '../canvas/geometry';
import type { Size } from '../canvas/view';
import { crcOf } from '../file/pngText';
import type { XmlElement } from '../file/xml';
import type { Shape } from '../model';
import { pictureBox, wholeOf } from '../picture';
import { namedForm, nameFor, placeAt } from './forms';
import { named, type Named } from './leaves';
import { share, x } from './parts';
import type { Sheet, Shot } from './sheet';

const DATA = /^data:image\/(?<kind>png|jpe?g|gif);base64,(?<data>.+)$/su;
type Native = { readonly ending: string; readonly bytes: Uint8Array; readonly size: Size };

const pairAt = (view: DataView, x1: number, y1: number, isLittle = false): Size => ({
  width: view.getUint16(x1, isLittle),
  height: view.getUint16(y1, isLittle),
});
/** The parts of a JPEG file that say its size have one of these names. */
const isFrame = (name: number): boolean =>
  name >= 0xc0 && name <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(name);
function jpegSize(view: DataView, at = 2): Size | undefined {
  if (at + 9 > view.byteLength || view.getUint8(at) !== 0xff) return undefined;
  if (isFrame(view.getUint8(at + 1))) return pairAt(view, at + 7, at + 5);
  return jpegSize(view, at + 2 + view.getUint16(at + 2));
}
/** Whether a photo says that it was taken with the camera on its side: a browser turns it, and PowerPoint does not. */
function isTurned(bytes: Uint8Array): boolean {
  // The mark of its way up is a short number, 0x0112, of which there is one, in either order of the bytes
  const head = Array.from(bytes.subarray(0, 65_536), (byte) => byte.toString(16).padStart(2, '0'));
  const found =
    /457869660000(?:..)*?(?:0112000300000001(?<big>.{4})|1201030001000000(?<little>.{4}))/u.exec(
      head.join(''),
    )?.groups;
  const way = found?.['big'] ?? found?.['little'] ?? '0001';
  return way !== '0001' && way !== '0100';
}

/** The picture as the file takes it over; nothing for a kind that it does not know. */
function nativeOf(address: string): Native | undefined {
  const { kind, data } = DATA.exec(address)?.groups ?? {};
  if (kind === undefined || data === undefined) return undefined;
  try {
    const bytes = Uint8Array.from(atob(data), (letter) => letter.codePointAt(0) ?? 0);
    const view = new DataView(bytes.buffer);
    if (kind === 'png') {
      const size = { width: view.getUint32(16), height: view.getUint32(20) };
      return { ending: 'png', bytes, size };
    }
    if (kind === 'gif') return { ending: 'gif', bytes, size: pairAt(view, 6, 8, true) };
    const size = isTurned(bytes) ? undefined : jpegSize(view);
    return size === undefined ? undefined : { ending: 'jpeg', bytes, size };
  } catch {
    // Damaged: the browser may still show some of it
    return undefined;
  }
}

/** Where all of the picture is in a box that it fits into, covers or fills. */
function fitted(box: Box, { width, height }: Size, fit: Shape['fit']): Box {
  if (fit === 'stretch' || width === 0 || height === 0) return box;
  const [across, down] = [box.width / width, box.height / height];
  const by = fit === 'cover' ? Math.max(across, down) : Math.min(across, down);
  const [wide, high] = [width * by, height * by];
  return {
    x: box.x + (box.width - wide) / 2,
    y: box.y + (box.height - high) / 2,
    width: wide,
    height: high,
  };
}
function common(a: Box, b: Box): Box {
  const [x1, y1] = [Math.max(a.x, b.x), Math.max(a.y, b.y)];
  return {
    x: x1,
    y: y1,
    width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - x1),
    height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - y1),
  };
}
const near = (a: number, b: number): boolean => Math.abs(a - b) < 0.5;
const isSame = (a: Box, b: Box): boolean =>
  near(a.x, b.x) && near(a.y, b.y) && near(a.width, b.width) && near(a.height, b.height);

/** A box in a shape, given from the corner of that, on the sheet: turned with it, around its middle. */
export function inTurned(outer: Box, rotation: number, inner: Box): Box {
  const flat = { ...inner, x: outer.x + inner.x, y: outer.y + inner.y };
  const spot = turned(middle(flat), middle(outer), rotation);
  return { ...flat, x: spot.x - flat.width / 2, y: spot.y - flat.height / 2 };
}

type Shown = {
  readonly called: Named;
  readonly file: string;
  readonly place: XmlElement;
  /** What is cut off at the left, the top, the right and the bottom. */
  readonly cut?: readonly number[];
  readonly form?: XmlElement;
  readonly rest?: readonly (XmlElement | undefined)[];
};
function picture(sheet: Sheet, { called, file, place, cut = [], form, rest = [] }: Shown) {
  const [l = 0, t = 0, r = 0, b = 0] = cut.map((part) => share(part));
  const isCut = l + t + r + b > 0;
  return x(
    'p:pic',
    {},
    named('p:nvPicPr', called, x('p:cNvPicPr', {}, x('a:picLocks', { noChangeAspect: true }))),
    x(
      'p:blipFill',
      {},
      x('a:blip', { 'r:embed': sheet.relations.add('image', `../media/${file}`) }),
      isCut ? x('a:srcRect', { l, t, r, b }) : undefined,
      x('a:stretch', {}, x('a:fillRect')),
    ),
    x('p:spPr', {}, place, form ?? namedForm('rect'), ...rest),
  );
}
export const shotPicture = (sheet: Sheet, { bytes, at }: Shot, called: Named): XmlElement =>
  picture(sheet, {
    called,
    file: sheet.media.add(`shot ${String(crcOf(bytes))} ${String(bytes.length)}`, 'png', bytes),
    place: placeAt('a:xfrm', at),
  });

/** The picture of a shape, or the part of it that is seen. */
export async function pictureOf(
  sheet: Sheet,
  shape: Shape,
  { box, rotation }: { readonly box: Box; readonly rotation: number },
  called: Named,
): Promise<XmlElement | undefined> {
  if (shape.image === undefined || shape.image === '') return undefined;
  const { crop, fit, image } = shape;
  const window = pictureBox(shape, box);
  // PowerPoint has other ways to change its colors: it gets the picture as it is seen
  const native = shape.tone === undefined ? nativeOf(image) : undefined;
  const form = shape.look.rounded ? nameFor({ ...shape, shape: 'image' }, box) : undefined;
  if (native !== undefined) {
    const all = fitted(wholeOf(window, crop), native.size, fit);
    const whole = common(wholeOf(window, crop), all);
    const seen = common(whole, window);
    if (seen.width === 0 || seen.height === 0) return undefined;
    // A round edge is around the shape, so only a picture that fills it can have it
    if (form === undefined || isSame(seen, { ...box, x: 0, y: 0 }))
      return picture(sheet, {
        called,
        file: sheet.media.add(image, native.ending, native.bytes),
        place: placeAt('a:xfrm', inTurned(box, rotation, seen), { rotation }),
        cut: [
          (seen.x - all.x) / all.width,
          (seen.y - all.y) / all.height,
          (all.x + all.width - seen.x - seen.width) / all.width,
          (all.y + all.height - seen.y - seen.height) / all.height,
        ],
        ...(form === undefined ? {} : { form }),
      });
  }
  const { look } = shape;
  const bare = { ...look, fill: undefined, stroke: undefined, body: undefined, shadow: false };
  const shot = await sheet.shoot({ ...shape, text: [], look: bare });
  return shot && shotPicture(sheet, shot, called);
}
