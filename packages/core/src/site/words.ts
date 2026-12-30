/** The text of a shape as HTML, and what CSS has to say beside the look of its letters so that it stands as it is drawn. */
import { splitAtFormulas } from '../draw/formulas';
import { GIVE, type Measure } from '../draw/text';
import { linesInRoom, roomIn, shrunk } from '../draw/textRoom';
import { standRule } from '../editor/flowRules';
import type { Rule } from '../editor/placeRules';
import { writeHtml } from '../file/htmlWrite';
import { plain, type Shape, type TextLook } from '../model';
import { textBox } from '../shapes/place';
import { isVertical } from '../textFlow';
import { linesOf } from './look';
import { textIdOf } from './memory';

/** Lines that fill the room up to this part would break in a browser that has the letters a little wider. */
const TIGHT = 0.96;
/** The look of what is there and not seen. */
export const NOTHING = {
  fill: undefined,
  gradient: undefined,
  paints: undefined,
  stroke: undefined,
  shadow: false,
  shade: undefined,
  effects: undefined,
  mix: undefined,
  opacity: 1,
  border: undefined,
  body: undefined,
  fade: undefined,
  sketch: undefined,
  rounded: false,
};

export const hasWords = ({ text, textLook }: Shape): boolean =>
  textLook.unseen !== true && plain(text).trim() !== '';
/** Whether a text can only be drawn: with formulas in it. */
export const isWritten = ({ text }: Shape, measure: Measure): boolean =>
  measure.formulas !== undefined &&
  splitAtFormulas(plain(text)).some((part) => typeof part !== 'string');

/**
 * The shape without its text, and that by itself where it does not stand in all of the box, or where other things lie in the
 * shape: they would take the look of the text over.
 */
export function apart(
  shape: Shape,
  isAlone: boolean,
): { readonly box: Shape; readonly words: Shape | undefined } {
  if (!hasWords(shape)) return { box: { ...shape, text: [] }, words: undefined };
  const { box, textLook } = shape;
  const { beside } = textLook;
  const area = textBox({ shape, box, rotation: 0 });
  const isWhole =
    area.width === box.width && area.height === box.height && beside.x === 0 && beside.y === 0;
  if (isWhole && isAlone && shape.stack === undefined) return { box: shape, words: undefined };
  // In all of the box, it begins within the lines of that
  const { top, right, bottom, left } = isWhole
    ? linesOf(shape)
    : { top: 0, right: 0, bottom: 0, left: 0 };
  const { inset } = textLook;
  const words: Shape = {
    ...shape,
    id: textIdOf(shape),
    name: undefined,
    component: undefined,
    parent: shape.id,
    shape: 'text',
    text: shape.text,
    look: {
      ...shape.look,
      ...NOTHING,
    },
    rotation: 0,
    image: undefined,
    chart: undefined,
    film: undefined,
    motion: undefined,
    way: undefined,
    stack: undefined,
    sizing: undefined,
    clips: undefined,
    scrolls: undefined,
    params: {},
    floats: true,
    masks: undefined,
    stays: undefined,
    tooltip: undefined,
    placed: undefined,
    box: {
      width: area.width - left - right,
      height: area.height - top - bottom,
      x: area.x + left + beside.x * box.width,
      y: area.y + top + beside.y * box.height,
    },
    anchors: isWhole ? { x: 'both', y: 'both' } : undefined,
    textLook: {
      ...textLook,
      beside: {
        x: 0,
        y: 0,
      },
      inset: {
        top: Math.max(0, inset.top - top),
        right: Math.max(0, inset.right - right),
        bottom: Math.max(0, inset.bottom - bottom),
        left: Math.max(0, inset.left - left),
      },
    },
  };
  return { box: { ...shape, text: [] }, words };
}

export type Wording = {
  readonly html: string;
  /** The shape with the letters as large as they are drawn. */
  readonly shape: Shape;
  readonly rules: readonly Rule[];
  /** How many lines are left of a text that ends with “…”. */
  readonly lines?: number | undefined;
};
/** Lines that were broken by hand are paragraphs where those stand apart, or begin farther in. */
function paragraphed(html: string, { paragraphGap: gap, firstIndent: indent }: TextLook): string {
  if (gap === undefined && indent === undefined) return html;
  const between =
    gap === undefined ? '<br>' : `<span style="display: block; height: ${String(gap)}px"></span>`;
  const inward =
    indent === undefined
      ? ''
      : `<span style="display: inline-block; width: ${String(indent)}px"></span>`;
  return html.replaceAll('<br>', between + inward);
}
export function worded(shape: Shape, measure: Measure): Wording {
  const { box, textLook: asked } = shape;
  const room = roomIn(asked, box);
  const { text, look } = shrunk({ text: shape.text, look: asked }, room, measure);
  const { lines } = linesInRoom({ text, look }, room, measure);
  const isAsTyped = lines.length === (plain(text).match(/\n/gu)?.length ?? 0) + 1;
  const isTight = lines.some(({ width }) => width > room.width * TIGHT);
  // Lines may be a little longer in a drawing than there is room, and not in a browser
  const isLong = lines.length > 1 && lines.some(({ width }) => width > room.width * 0.995);
  const { inset } = look;
  const give = isLong ? Math.ceil(room.width * (GIVE - 1)) : 0;
  const lined = asked.long === 'cut' ? lines.length : undefined;
  // CSS lets a line without room begin at the left edge, and not stand over both. One without other elements can be put in the middle
  const html = paragraphed(writeHtml(text), look);
  const isOver =
    !isVertical(look) &&
    !look.wraps &&
    lined === undefined &&
    look.align !== 'left' &&
    lines.some(({ width }) => width > room.width) &&
    !html.includes('<');
  const { back, edge } = look;
  const stand = standRule(look);
  return {
    html,
    // What cuts it is said of the lines and not of the box, in which they have a place
    shape: {
      ...shape,
      text,
      textLook: {
        ...look,
        long: undefined,
        maxLines: undefined,
        inset: {
          ...inset,
          right: Math.max(0, inset.right - give),
        },
      },
    },
    rules: [
      ['display', isOver ? 'grid' : undefined],
      ['justify-content', isOver ? look.align : undefined],
      ['align-content', stand === 'start' ? undefined : stand],
      [
        'white-space',
        look.wraps && isAsTyped && isTight && lined === undefined ? 'nowrap' : undefined,
      ],
      ['background', shape.look.fill === undefined ? back : undefined],
      ['outline', edge === undefined ? undefined : `1px solid ${edge}`],
    ],
    lines: lined,
  };
}
