/** Shapes in a PowerPoint file: each is one there too, with its text in it, wherever the format has words for it. */
import type { Box } from '../canvas/geometry';
import { faded } from '../draw/fading';
import { splitAtFormulas } from '../draw/formulas';
import { textAround } from '../draw/textMarks';
import { linesInRoom, roomIn } from '../draw/textRoom';
import { shapeMark } from '../draw/thingMarks';
import type { XmlElement } from '../file/xml';
import { plain, type Shape, type TextLook } from '../model';
import { asRuled, textBox, type Placed } from '../shapes/place';
import type { Sides } from '../stack';
import { namedForm, nameFor, ownForm, placeAt, ROOM } from './forms';
import { grouped, leafFill, leafLine, leavesOf, named, type Leaf, type Named } from './leaves';
import { textBody, type Lettering, type Written } from './letters';
import { shadowOf } from './looks';
import { x } from './parts';
import { inTurned, pictureOf, shotPicture } from './pictures';
import { linkOf, type Sheet } from './sheet';

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
/** Letters are a little wider in one program than in another: a line that just had room is not broken there. */
const SPARE = 1.04;

/** What it is called among the things of the slide. */
const nameOf = (shape: Shape, text: string): string => {
  const said = (shape.name ?? text.split('\n', 1)[0]?.trim() ?? '').slice(0, 60);
  // A form of its own has all of its outline in its name
  return said === '' ? shape.shape.replace(/\(.*$/su, '') : said;
};

export const hasFormulas = ({ measure }: Sheet, text: Shape['text']): boolean =>
  measure.formulas !== undefined &&
  text.some((run) => splitAtFormulas(run.text).some((part) => typeof part !== 'string'));
export const letteringOf = (
  sheet: Sheet,
  { look, styled }: Pick<Shape, 'look' | 'styled'>,
): Lettering => ({
  theme: sheet.theme,
  style: styled?.color,
  alpha: look.opacity * (look.fade?.text ?? 1),
});

/**
 * The free room at the sides of a text, less where a line only just fits: that would be broken there, where letters are a
 * little wider.
 */
function spared(look: TextLook, width: number, room: number): Sides {
  const { inset, align } = look;
  const need =
    look.wraps && !look.sideways && width <= room ? width * (SPARE - 1) + 1 - (room - width) : 0;
  if (need <= 0) return inset;
  const [left, right] = { left: [0, need], center: [need / 2, need / 2], right: [need, 0] }[align];
  return {
    ...inset,
    left: Math.max(0, inset.left - (left ?? 0)),
    right: Math.max(0, inset.right - (right ?? 0)),
  };
}

type Inside = {
  readonly written: Written;
  /** From the corner of the shape. Left out, the text is in the shape itself. */
  readonly apart?: Box;
};
/** Where the text of a shape goes: into it, or into a box of its own when it stands beside it or has something behind it. */
function insideOf(placed: Placed, sheet: Sheet, area: Box): Inside {
  const { shape, said } = placed;
  const { textLook: look } = shape;
  const text = said?.text ?? shape.text;
  const room = roomIn(look, area);
  const { look: seen, lines } = linesInRoom({ text, look }, room, sheet.measure);
  const widest = Math.max(0, ...lines.map((line) => line.width));
  const written = {
    text,
    look,
    inset: spared(look, widest, room.width),
    shrunk: seen.size / look.size,
    isTitle: shape.slot === 'title',
  };
  const isBeside = look.beside.x !== 0 || look.beside.y !== 0;
  const isBare = area.width === 0 || area.height === 0;
  if (look.back !== undefined || look.edge !== undefined || isBare) {
    const around = textAround(text, look, area, sheet.measure);
    const spare = around.width * (SPARE - 1);
    const apart = { ...around, x: around.x - spare / 2, width: around.width + spare };
    return { written: { ...written, inset: NONE }, apart };
  }
  const apart = {
    ...area,
    x: area.x + look.beside.x * area.width,
    y: area.y + look.beside.y * area.height,
  };
  return isBeside ? { written, apart } : { written };
}
/** Whether the widest line has room in a form that is not as wide as its box where the text is. */
function hasRoom({ text, look, inset }: Written, box: Box, part: number, sheet: Sheet): boolean {
  if (text.length === 0) return true;
  const { width, height } = textAround(text, look, { ...box, x: 0, y: 0 }, sheet.measure);
  const isPlain =
    inset.left < 8 && inset.right < 8 && look.align === 'center' && look.valign === 'middle';
  return isPlain && width * SPARE <= box.width * part && height <= box.height * part;
}

const backOf = (look: TextLook, { theme }: Pick<Sheet, 'theme'>): readonly XmlElement[] => [
  leafFill({ ...PLAIN, fill: look.back }, PLAIN_LOOK, { theme }),
  leafLine({ ...PLAIN, stroke: look.edge }, PLAIN_LOOK, { theme }),
];
const PLAIN: Leaf = {
  path: [],
  fill: undefined,
  fillAlpha: 1,
  stroke: undefined,
  strokeAlpha: 1,
  width: 1,
  dash: [],
};
const PLAIN_LOOK = {
  fill: undefined,
  gradient: undefined,
  gradientTo: 'south',
  body: undefined,
  stroke: undefined,
  strokeWidth: 1,
  dash: [],
  opacity: 1,
  rounded: false,
  shadow: false,
  sketch: undefined,
} as const;

/** A box with nothing but a text. */
export const textShape = (
  sheet: Pick<Sheet, 'theme'>,
  called: Named,
  {
    box,
    rotation = 0,
    written,
    lettering,
    holder,
  }: {
    box: Box;
    rotation?: number;
    written: Written;
    lettering: Lettering;
    holder?: XmlElement | undefined;
  },
): XmlElement =>
  x(
    'p:sp',
    {},
    named(
      'p:nvSpPr',
      called,
      holder === undefined
        ? x('p:cNvSpPr', { txBox: true })
        : x('p:cNvSpPr', {}, x('a:spLocks', { noGrp: true })),
      holder,
    ),
    x(
      'p:spPr',
      {},
      placeAt('a:xfrm', box, { rotation }),
      namedForm('rect'),
      ...backOf(written.look, sheet),
    ),
    // One that waits for its text has none, and PowerPoint says there what belongs in it
    textBody('p:txBody', written, lettering),
  );

/** The paths that a shape is drawn with, from the corner of its box. */
function drawnWith({ shape, box, rotation, edges }: Placed, { measure }: Sheet): Leaf[] {
  const bare: Shape = {
    ...shape,
    text: [],
    image: undefined,
    link: undefined,
    tooltip: undefined,
    look: { ...shape.look, shadow: false },
  };
  const leaves = leavesOf(
    faded(shapeMark({ shape: bare, box, rotation, edges }, { measure, live: false }), bare),
  );
  // A picture is drawn over what is behind it, and has its edge around it
  if (shape.shape !== 'image' || (shape.look.fill ?? shape.look.stroke) === undefined)
    return leaves;
  return leavesOf(
    faded(
      shapeMark(
        { shape: { ...bare, shape: 'rectangle' }, box, rotation, edges: undefined },
        { measure, live: false },
      ),
      bare,
    ),
  );
}

/** The shape as it is in the file: one element, or a group of them; nothing for one that shows nothing. */
export async function shapeOf(
  sheet: Sheet,
  known: Placed,
  holder?: XmlElement,
): Promise<XmlElement | undefined> {
  const placed = asRuled(known);
  const { shape, box, rotation, said } = placed;
  const { look, styled } = shape;
  const text = shape.textLook.unseen === true ? [] : (said?.text ?? shape.text);
  const words = plain(text);
  const called: Named = {
    id: sheet.idOf(shape.id),
    name: nameOf(shape, words),
    tells: said?.tooltip ?? shape.tooltip,
    link: linkOf(sheet, shape.link),
  };
  const lettering = letteringOf(sheet, shape);
  const area = textBox(placed);
  const isDrawn = words !== '' && hasFormulas(sheet, text);
  const inside = insideOf({ ...placed, said: { tooltip: said?.tooltip, text } }, sheet, area);
  const hasText = words !== '' && !isDrawn;
  const leaves = drawnWith(placed, sheet);
  const boxed = (inner: Box): Box => inTurned(box, rotation, inner);

  if (leaves.length === 0 && shape.image === undefined && !isDrawn) {
    if (!hasText && holder === undefined) return undefined;
    const at = inside.apart ?? area;
    sheet.ties.set(shape.id, 'four');
    const wide = { box: boxed(at), rotation, written: inside.written, lettering, holder };
    return textShape(sheet, called, wide);
  }
  const isOwnText = hasText && leaves.length === 1 && inside.apart === undefined;
  const painted = { theme: sheet.theme, styled };
  const formOfLeaf = (leaf: Leaf): XmlElement => {
    const isWhole = area.width === box.width && area.height === box.height;
    const room = ROOM[{ ellipse: 'ellipse', rhombus: 'diamond' }[shape.shape] ?? ''] ?? 1;
    const isKnown =
      leaves.length === 1 &&
      look.sketch === undefined &&
      isWhole &&
      (!isOwnText || room === 1 || hasRoom(inside.written, box, room, sheet));
    const own = isKnown ? nameFor(shape, box) : undefined;
    return (
      own ??
      ownForm(leaf.path, box, {
        isOpen: leaf.fill === undefined && shape.shape === 'line',
        room: isWhole ? undefined : area,
      })
    );
  };
  sheet.ties.set(shape.id, 'four');
  const shapeIn = (leaf: Leaf, i: number): XmlElement => {
    const isRoundRoom = isOwnText && ['ellipse', 'rhombus'].includes(shape.shape);
    const form = formOfLeaf(leaf);
    if (form.attrs['prst'] === 'ellipse') sheet.ties.set(shape.id, 'round');
    const inset = isRoundRoom && form.name === 'a:prstGeom' ? NONE : inside.written.inset;
    return x(
      'p:sp',
      {},
      named(
        'p:nvSpPr',
        i === 0 ? called : { ...called, id: sheet.nextId(), tells: undefined },
        x('p:cNvSpPr'),
        leaves.length === 1 ? holder : undefined,
      ),
      x(
        'p:spPr',
        {},
        placeAt('a:xfrm', box, { rotation }),
        form,
        leafFill(leaf, look, painted),
        leafLine(leaf, look, painted),
        i === 0 ? shadowOf(look) : undefined,
      ),
      isOwnText ? textBody('p:txBody', { ...inside.written, inset }, lettering) : undefined,
    );
  };
  const parts: XmlElement[] = leaves.map(shapeIn);
  const extra = (): Named => ({ ...called, id: sheet.nextId(), tells: undefined });
  const first = (): Named => (parts.length === 0 ? called : extra());
  const image = await pictureOf(sheet, shape, { box, rotation }, first());
  // The edge of a picture is over it, and what is behind it below
  if (image !== undefined) {
    const isFramed = shape.shape === 'image' && look.fill === undefined;
    if (isFramed) parts.unshift(image);
    else parts.push(image);
  }
  if (isDrawn) {
    const bare = { ...look, fill: undefined, stroke: undefined, body: undefined, shadow: false };
    const shot = await sheet.shoot({ ...shape, text, image: undefined, look: bare });
    if (shot !== undefined) parts.push(shotPicture(sheet, shot, { ...first(), tells: words }));
  } else if (hasText && !isOwnText) {
    const at = inside.apart ?? area;
    parts.push(
      textShape(sheet, first(), { box: boxed(at), rotation, written: inside.written, lettering }),
    );
  }
  const [only] = parts;
  if (parts.length < 2) return only;
  return grouped({ id: sheet.nextId(), name: called.name }, box, parts);
}
