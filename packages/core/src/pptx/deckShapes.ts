/** Shapes, texts and pictures of a PowerPoint file as ours. */
import { NO_THING, type ThingId } from '../brands';
import { fontOf, guessed } from '../draw/text';
import { toPage, targetOf } from '../file/address';
import { newShape } from '../file/fresh';
import type { XmlElement } from '../file/xml';
import { plain, type Shape } from '../model';
import { soundCrop } from '../picture';
import type { Slot } from '../slide';
import type { Sides } from '../stack';
import { formIn, type DeckForm } from './deckForms';
import { fillBy, fillIn, shadowIn, strokeOf, type Filling } from './deckLooks';
import { treeIn, type DeckWork } from './deckPart';
import type { Stand } from './deckSpace';
import { toldIn, type Told } from './deckText';
import { allIn, deepIn, into, isOn, partFrom, tidy } from './deckXml';

/** What an element is called and leads to, whatever it is. */
export type About = Pick<Shape, 'name' | 'tooltip' | 'link' | 'hidden'>;
const isSafe = (address: string | undefined): address is string => targetOf(address) !== undefined;

/** Where a press leads: out of the drawing, or to another slide. */
export function linkIn(
  link: XmlElement | undefined,
  { part, pageOf }: DeckWork,
): string | undefined {
  if (link === undefined) return undefined;
  const id = link.attrs['r:id'] ?? '';
  const address = part.addresses.get(id);
  if (address !== undefined) return isSafe(address) ? address : undefined;
  const page = pageOf(part.files.get(id) ?? '');
  return page === undefined ? undefined : toPage(page);
}
/** PowerPoint gives each thing a name with a number, which says nothing. */
const MADE = /^\D*\s\d+$/u;
export function aboutOf(element: XmlElement, work: DeckWork, text = ''): About {
  const own = allIn(element)
    .map((one) => into(one, 'cNvPr'))
    .find((one) => one !== undefined);
  const { name = '', descr = '', hidden } = own?.attrs ?? {};
  const link = linkIn(into(own, 'hlinkClick'), work);
  const says = name !== '' && !MADE.test(name) && !text.startsWith(name);
  return {
    hidden: isOn(hidden),
    ...(says ? { name } : {}),
    ...(descr === '' ? {} : { tooltip: descr }),
    ...(link === undefined ? {} : { link }),
  };
}

const KINDS: Readonly<Record<string, string>> = {
  ctrTitle: 'title',
  subTitle: 'body',
  obj: 'body',
};
const kindOf = (place: XmlElement): string => {
  const { type = 'obj' } = place.attrs;
  return KINDS[type] ?? type;
};
export const placeIn = (element: XmlElement): XmlElement | undefined =>
  allIn(element)
    .map((one) => into(one, 'nvPr', 'ph'))
    .find((one) => one !== undefined);
/** The same place on the layout and on the master, which say what a shape at it does not. */
export function placesFor(element: XmlElement, { behind, master }: DeckWork): XmlElement[] {
  const place = placeIn(element);
  if (place === undefined) return [];
  return behind.flatMap((part) => {
    const all = deepIn(treeIn(part), 'sp').flatMap((shape) => {
      const own = placeIn(shape);
      return own === undefined ? [] : [{ shape, own }];
    });
    const { idx } = place.attrs;
    const same =
      part === master
        ? undefined
        : all.find(({ own }) => idx !== undefined && own.attrs['idx'] === idx);
    const found = same ?? all.find(({ own }) => kindOf(own) === kindOf(place));
    return found === undefined ? [] : [found.shape];
  });
}
const SLOTS: Readonly<Record<string, Slot>> = {
  title: 'title',
  ctrTitle: 'title',
  subTitle: 'subtitle',
  body: 'body',
  obj: 'body',
};
const slotOf = (element: XmlElement): Slot | undefined => {
  const place = placeIn(element);
  return place && SLOTS[place.attrs['type'] ?? 'obj'];
};

/** The text of a shape, with all that says how it looks. */
function saidIn(element: XmlElement, places: readonly XmlElement[], work: DeckWork): Told {
  const place = placeIn(element);
  const styles = into(work.master?.root, 'txStyles');
  const kind = place && kindOf(place);
  const ofMaster =
    kind === undefined
      ? undefined
      : into(
          styles,
          kind === 'title' ? 'titleStyle' : kind === 'body' ? 'bodyStyle' : 'otherStyle',
        );
  const bodies = places.map((one) => into(one, 'txBody'));
  const body = into(element, 'txBody');
  const font = into(element, 'style', 'fontRef');
  return toldIn(body, {
    theme: work.theme,
    styleOf: work.painter.styleOf,
    styles: [
      into(body, 'lstStyle'),
      ...bodies.map((one) => into(one, 'lstStyle')),
      ofMaster,
      work.usual,
    ],
    bodies: bodies.map((one) => into(one, 'bodyPr')),
    letters:
      font &&
      ({
        name: 'rPr',
        attrs: {},
        children: [{ name: 'solidFill', attrs: {}, children: font.children }],
      } satisfies XmlElement),
    isTitle: slotOf(element) === 'title',
    linkOf: (link) => linkIn(link, work),
  });
}

/** What a form leaves beside a text. One that has room in the middle of a round form stands there anyway. */
function roomFor({ room, shape }: DeckForm, { look, text }: Told, { width, height }: Stand['box']) {
  const { inset } = look;
  const isRound = shape === 'ellipse' || shape === 'rhombus';
  const whole = { ...newShape('text', NO_THING, { x: 0, y: 0, width, height }).textLook, ...look };
  const lines = plain(text).split('\n');
  const widest = Math.max(...lines.map((line) => guessed(line, fontOf({ text: line }, whole))));
  const isSmall =
    widest <= width * (1 - room.left - room.right) &&
    lines.length * whole.size * whole.lineHeight <= height * (1 - room.top - room.bottom);
  if (isRound && isSmall && look.align === 'center' && look.valign === 'middle') return inset;
  return {
    top: tidy(inset.top + room.top * height),
    right: tidy(inset.right + room.right * width),
    bottom: tidy(inset.bottom + room.bottom * height),
    left: tidy(inset.left + room.left * width),
  } satisfies Sides;
}

/** The part of a picture that is seen. */
function cropOf(blip: XmlElement): Shape['crop'] {
  const { l, t, r, b } = into(blip, 'srcRect')?.attrs ?? {};
  return soundCrop({
    left: partFrom(l) ?? 0,
    top: partFrom(t) ?? 0,
    right: partFrom(r) ?? 0,
    bottom: partFrom(b) ?? 0,
  });
}
/** What stands where a picture is of a kind that a browser does not show. */
export const MISSING = { stroke: '#999999', strokeWidth: 1, dash: [3, 3] } as const;

export type Placing = {
  readonly id: ThingId;
  readonly parent: ThingId;
  readonly stand: Stand;
  /** What fills the group that it lies in. */
  readonly outer: Filling | undefined;
};
const faded = (fill: number, stroke: number, text: number): Shape['look']['fade'] => {
  const fade = {
    ...(fill < 1 ? { fill } : {}),
    ...(stroke < 1 ? { stroke } : {}),
    ...(text < 1 ? { text } : {}),
  };
  return Object.keys(fade).length === 0 ? undefined : fade;
};

/** A shape, a text or a picture. Nothing for a place on the slide that nobody used. */
export function shapeFrom(
  element: XmlElement,
  { id, parent, stand, outer }: Placing,
  work: DeckWork,
): Shape | undefined {
  const { painter, part } = work;
  const places = placesFor(element, work);
  const holders = [element, ...places].map((one) => into(one, 'spPr'));
  const said = saidIn(element, places, work);
  const words = plain(said.text);
  const slot = element.name === 'pic' ? undefined : slotOf(element);
  if (
    words === '' &&
    slot === undefined &&
    placeIn(element) !== undefined &&
    element.name !== 'pic'
  )
    return undefined;
  const form = formIn(holders, stand.box);
  const style = into(element, 'style');
  const picture = into(element, 'blipFill');
  const filling =
    holders.map((one) => fillIn(one, painter, { outer })).find((one) => one !== undefined) ??
    fillBy(into(style, 'fillRef'), painter);
  const stroke = strokeOf(
    holders.map((one) => into(one, 'ln')),
    into(style, 'lnRef'),
    painter,
  );
  const blip = picture ?? filling?.blip;
  const image = part.pictures.get(into(blip, 'blip')?.attrs['r:embed'] ?? '');
  const isMissing = blip !== undefined && image === undefined;
  const isSeen = isMissing || (stroke.look.stroke !== undefined && form.isDrawn);
  const fill = form.isFilled ? filling : undefined;
  const shadow = shadowIn(holders[0], into(style, 'effectRef'), painter);
  const isPlain = form.shape === 'rectangle' && !form.rounded;
  const isBare = fill?.look.fill === undefined && fill?.look.paints === undefined && !isSeen;
  const isText = isPlain && isBare && blip === undefined && (words !== '' || slot !== undefined);
  // Nothing of it is seen, as with the boxes that only catch presses: it stays, so that those still work
  const shape =
    image !== undefined && form.shape === 'rectangle' ? 'image' : isText ? 'text' : form.shape;
  const base = newShape(shape, parent, stand.box);
  const { fill: _, ...paints } = fill?.look ?? {};
  const opacity = partFrom(into(blip, 'blip', 'alphaModFix')?.attrs['amt']) ?? 1;
  const styled = {
    ...(fill?.style === undefined ? {} : { fill: fill.style }),
    ...(isSeen && stroke.style !== undefined ? { stroke: stroke.style } : {}),
    ...(words === '' && slot === undefined
      ? {}
      : said.style === undefined
        ? {}
        : { color: said.style }),
  };
  const crop = blip && cropOf(blip);
  const about = aboutOf(element, work, words);
  const link = about.link ?? said.link;
  return {
    ...base,
    ...about,
    ...(link === undefined ? {} : { link }),
    id,
    rotation: stand.rotation,
    flipX: stand.flipX,
    flipY: stand.flipY,
    params: { ...base.params, ...form.params },
    text: said.text,
    ...(form.way === undefined ? {} : { way: form.way }),
    ...(slot === undefined ? {} : { slot }),
    ...(image === undefined
      ? {}
      : { image, fit: 'stretch', ...(crop === undefined ? {} : { crop }) }),
    ...(Object.keys(styled).length === 0 ? {} : { styled }),
    look: {
      ...base.look,
      ...paints,
      fill: fill?.look.fill,
      ...(isMissing ? MISSING : isSeen ? stroke.look : { stroke: undefined }),
      rounded: form.rounded,
      opacity: Math.min(1, Math.max(0, opacity)),
      ...shadow,
      fade: faded(fill?.alpha ?? 1, stroke.alpha, said.alpha),
    },
    textLook: { ...base.textLook, ...said.look, inset: roomFor(form, said, stand.box) },
  };
}
