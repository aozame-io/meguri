/** The shapes of a page as the things of a drawing. */
import { NO_THING, ThingId, sure } from '../brands';
import { tidy } from '../canvas/marks';
import { newShape } from '../file/fresh';
import { elementsOf, type XmlElement } from '../file/xml';
import type { Look, Shape, Thing } from '../model';
import type { Placed } from '../shapes/place';
import { aboutOf } from './about';
import { formFor, type Drawn } from './forms';
import { cornerOf, standOf, type Frame, type Stand } from './frames';
import { outlinesOf } from './geometry';
import { labeled } from './labels';
import { asInFile, isLineLike, lineFor, type Fastenings, type LineParts } from './lines';
import { INCH, lookOf, type Paints } from './look';
import { sheetOf, type Sheet } from './sheet';
import { writtenIn, type Written } from './text';

export type Source = {
  readonly paints: Paints;
  readonly styles: (own: readonly XmlElement[]) => XmlElement[];
  /** The shapes of the masters, by the number of the master and then by their own. */
  readonly masters: ReadonlyMap<string, ReadonlyMap<string, XmlElement>>;
  /** The pictures, by the element that shows them; nothing for one that a browser cannot show. */
  readonly pictures: ReadonlyMap<XmlElement, string>;
  /** The ids of the pages by their names. */
  readonly pages: ReadonlyMap<string, string>;
};
export type PageSource = {
  readonly source: Source;
  readonly shapes: readonly XmlElement[];
  readonly fastenings: Fastenings;
  readonly frame: Frame;
  /** Units of a drawing for one of the file. */
  readonly scale: number;
  /** What the page says for all its shapes. */
  readonly themed: XmlElement;
  readonly layers: ReadonlyMap<string, { readonly isHidden: boolean; readonly isLocked: boolean }>;
  readonly layer: ThingId;
  /** What the ids of its things begin with. */
  readonly prefix: string;
};

const shapesIn = (element: XmlElement): XmlElement[] =>
  elementsOf(element, 'Shapes').flatMap((list) => elementsOf(list, 'Shape'));
/** All the shapes in it by their numbers, however deep. */
export const byNumber = (element: XmlElement): Map<string, XmlElement> =>
  new Map(shapesDeep(element).map((shape) => [shape.attrs['ID'] ?? '', shape]));
function shapesDeep(element: XmlElement): XmlElement[] {
  const found = shapesIn(element);
  // The list grows while it is gone through
  // oxlint-disable-next-line no-restricted-syntax -- the list grows while it is gone through
  for (const shape of found) found.push(...shapesIn(shape));
  return found;
}
/** The shapes of the master of a shape, without those that are taken away in it. */
function modelsFor(
  element: XmlElement,
  masters: Source['masters'],
): ReadonlyMap<string, XmlElement> | undefined {
  const all = masters.get(element.attrs['Master'] ?? '');
  const gone = shapesDeep(element).filter(({ attrs }) => attrs['Del'] === '1');
  if (all === undefined || gone.length === 0) return all;
  const names = new Set(gone.map(({ attrs }) => attrs['MasterShape']));
  return new Map([...all].filter(([name]) => !names.has(name)));
}
const firstOf = (master: ReadonlyMap<string, XmlElement> | undefined): XmlElement | undefined =>
  master === undefined ? undefined : [...master.values()][0];

const same = (a: number, b: number): boolean => Math.abs(a - b) < 1;

/** One shape with all that is known of it. */
type Known = {
  readonly id: ThingId;
  readonly parent: ThingId;
  readonly sheet: Sheet;
  readonly stand: Stand;
};

export function thingsOf(page: PageSource): Thing[] {
  const { source, scale, prefix } = page;
  const { paints } = source;
  const targets = new Map<string, { id: ThingId; frame: Frame }>();
  /** A line is made last, and stands until then in its place in the row. */
  const waiting = new Map<string, LineParts & { readonly number: string }>();

  function shaped({ id, parent, stand }: Known, drawn: Drawn | undefined, sheet: Sheet): Shape {
    const { frame, center, rotation } = stand;
    const box = {
      x: tidy(center.x - frame.width / 2),
      y: tidy(center.y - frame.height / 2),
      width: tidy(frame.width),
      height: tidy(frame.height),
    };
    const shape = newShape(drawn?.shape ?? 'text', parent, box);
    const look = lookOf(sheet, paints);
    return {
      ...shape,
      id,
      rotation: tidy(((rotation % 360) + 360) % 360),
      flipX: frame.flipX,
      flipY: frame.flipY,
      params: drawn?.params ?? {},
      foldable: false,
      look: {
        ...look,
        fill: drawn?.isFilled === true ? look.fill : undefined,
        gradient: drawn?.isFilled === true ? look.gradient : undefined,
        stroke: drawn?.isDrawn === true ? look.stroke : undefined,
        rounded: drawn?.rounded === true,
      },
    };
  }

  const withText = (shape: Shape, written: Written | undefined, sheet: Sheet): Shape =>
    labeled(shape, written, sheet, scale);

  const stateOf = (sheet: Sheet): { hidden: boolean; locked: boolean } => {
    const on = (sheet.text('LayerMember') ?? '')
      .split(';')
      .flatMap((name) => page.layers.get(name.trim()) ?? []);
    return {
      hidden: on.length > 0 && on.every(({ isHidden }) => isHidden),
      locked: on.some(({ isLocked }) => isLocked),
    };
  };

  function pictureOf(own: readonly XmlElement[]): { image?: string; isMissing: boolean } {
    const [data] = own.flatMap((one) => elementsOf(one, 'ForeignData').slice(0, 1));
    const image = data === undefined ? undefined : source.pictures.get(data);
    return image === undefined ? { isMissing: data !== undefined } : { image, isMissing: false };
  }

  function thingsIn(
    element: XmlElement,
    outer: Frame,
    parent: ThingId,
    master: ReadonlyMap<string, XmlElement> | undefined,
  ): Thing[] {
    const { attrs } = element;
    if (attrs['Type'] === 'Guide' || attrs['Del'] === '1') return [];
    const near = attrs['Master'] === undefined ? master : modelsFor(element, source.masters);
    const model =
      attrs['MasterShape'] === undefined
        ? attrs['Master'] === undefined
          ? undefined
          : firstOf(near)
        : near?.get(attrs['MasterShape']);
    const own = model === undefined ? [element] : [element, model];
    const sheet = sheetOf(own, [...source.styles(own), page.themed]);
    const number = attrs['ID'] ?? NO_THING;
    const id = sure(ThingId, `${prefix}${number}`);
    const size = { width: sheet.number('Width'), height: sheet.number('Height') };
    const outlines = outlinesOf(sheet, size, scale);
    const about = aboutOf(sheet, source.pages);
    const state = stateOf(sheet);
    const isLine = isLineLike(sheet, outlines);
    const written = writtenIn(own, sheet, paints, isLine);
    const [outline] = outlines;
    if (isLine && outline !== undefined) {
      const parts = { id, parent, sheet, outer, outline, written, about, paints, scale, number };
      waiting.set(id, parts);
      // Its real ends are only known at the end
      return [{ ...lineFor(parts, undefined, targets).line, ...state }];
    }
    const stand = standOf(sheet, outer, scale);
    targets.set(number, { id, frame: stand.frame });
    const known: Known = { id, parent, sheet, stand };
    const { image, isMissing } = pictureOf(own);
    const drawn = formFor(
      outlines,
      { width: stand.frame.width, height: stand.frame.height },
      sheet.number('Rounding') * INCH,
    );
    if (image !== undefined || isMissing) {
      const picture = shaped(
        known,
        isMissing
          ? { shape: 'rectangle', isFilled: false, isDrawn: true, params: {}, rounded: false }
          : undefined,
        sheet,
      );
      const look: Look = isMissing
        ? { ...picture.look, stroke: '#999999', dash: [3, 3] }
        : picture.look;
      return [
        {
          ...withText(picture, written, sheet),
          ...about,
          ...state,
          look,
          // A line around a picture is as often said by mistake as meant
          ...(image === undefined
            ? {}
            : { shape: 'image', image, look: { ...look, fill: undefined, stroke: undefined } }),
        },
      ];
    }
    const listed = shapesIn(element);
    const inner =
      listed.length === 0 && model !== undefined
        ? shapesIn(model)
            .filter(({ attrs: at }) => near?.has(at['ID'] ?? '') === true)
            .map((one): XmlElement => ({
              name: 'Shape',
              attrs: {
                ID: `${number}.${one.attrs['ID'] ?? ''}`,
                MasterShape: one.attrs['ID'] ?? '',
              },
              children: [],
            }))
        : listed;
    if (inner.length === 0) {
      if (drawn === undefined && written === undefined) return [];
      return [{ ...withText(shaped(known, drawn, sheet), written, sheet), ...about, ...state }];
    }
    const things = inner.flatMap((one) => thingsIn(one, stand.frame, id, near));
    const shapeOf = (formed: Drawn | undefined, name: ThingId): Shape => {
      const { frame } = stand;
      const center = { x: frame.width / 2, y: frame.height / 2 };
      const shape = shaped(
        { ...known, id: name, parent: id, stand: { frame, center, rotation: 0 } },
        formed,
        sheet,
      );
      return shape;
    };
    const [only] = things;
    // One form in a group of its own, as some programs write each shape
    if (
      drawn === undefined &&
      things.length === 1 &&
      only?.kind === 'shape' &&
      only.text.length === 0 &&
      only.shape !== 'group' &&
      same(only.box.width, stand.frame.width) &&
      same(only.box.height, stand.frame.height) &&
      same(only.box.x, 0) &&
      same(only.box.y, 0) &&
      only.rotation === 0
    ) {
      const plain = shaped(known, undefined, sheet);
      const { shape, params, look, flipX, flipY, image: shown } = only;
      targets.set(only.id.slice(prefix.length), { id, frame: stand.frame });
      return [
        {
          ...withText(
            { ...plain, shape, params, look, flipX, flipY, image: shown },
            written,
            sheet,
          ),
          ...about,
          ...state,
        },
      ];
    }
    if (things.length === 0 && drawn === undefined && written === undefined) return [];
    const group: Shape = {
      ...shaped(known, undefined, sheet),
      shape: 'group',
      flipX: false,
      flipY: false,
      ...about,
      ...state,
    };
    const behind = drawn === undefined ? [] : [shapeOf(drawn, sure(ThingId, `${id}-form`))];
    // Lines end at the edge of what is drawn, and not at that of the box around it
    if (behind[0] !== undefined) targets.set(number, { id: behind[0].id, frame: stand.frame });
    const label =
      written === undefined
        ? []
        : [withText(shapeOf(undefined, sure(ThingId, `${id}-text`)), written, sheet)];
    return [group, ...behind, ...things, ...label];
  }

  const things = page.shapes.flatMap((shape) => thingsIn(shape, page.frame, page.layer, undefined));
  const byId = new Map(things.map((thing) => [thing.id, thing]));
  const frames = new Map([...targets.values()].map(({ id, frame }) => [id, frame]));
  const find = (id: ThingId): Placed | undefined => {
    const shape = byId.get(id);
    const frame = frames.get(id);
    if (shape?.kind !== 'shape' || frame === undefined) return undefined;
    const { width, height, rotation } = frame;
    return { shape, box: { ...cornerOf(frame), width, height }, rotation };
  };
  return things.map((thing) => {
    const parts = waiting.get(thing.id);
    if (parts === undefined) return thing;
    const line = lineFor(parts, page.fastenings.get(parts.number), targets);
    return Object.assign(asInFile(line, parts, find), {
      hidden: thing.hidden,
      locked: thing.locked,
    });
  });
}
