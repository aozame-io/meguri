/**
 * Writes a drawing as a `.drawio` file. A thing that came from a file is written as the cell it was, with only
 * those parts changed that now read differently: what we do not know of stays as it is.
 */
import { ThingId, sure } from '../brands';
import { sameBox, samePoint, type Point } from '../canvas/geometry';
import { tidy } from '../canvas/marks';
import type { Diagram, End, Line, Page, Shape, TextLook, Thing } from '../model';
import { sameLetters } from '../runs';
import { withAboutIn } from './about';
import { withOwnColors } from './cloudNames';
import { colorOf } from './color';
import { changesOf, entriesOf, type Entries } from './entries';
import { asInFiles } from './frames';
import { blank, BLANK_PAGE, newBase } from './fresh';
import { textAsKept } from './htmlPatch';
import { isAsRead } from './kept';
import { styleOfNew } from './names';
import { withPageIn } from './pageExtras';
import { geometryOf, readCell } from './readCell';
import { STRAIGHT } from './routes';
import { withSharedIn } from './shared';
import { sheetsAs } from './sheets';
import { sizeAs } from './slides';
import { strangeOf } from './strange';
import { NAME, parseStyle, patchStyle } from './style';
import {
  el,
  elementsOf,
  replaced,
  withAttrs,
  writeXml,
  type XmlElement,
  type XmlNode,
} from './xml';

const numbered = (value: number): string => String(tidy(value));
const pointAs = ({ x, y }: Point, as?: string): XmlElement =>
  el('mxPoint', { x: numbered(x), y: numbered(y), ...(as === undefined ? {} : { as }) });

const sameMaybe = (a: Point | undefined, b: Point | undefined): boolean =>
  a === undefined || b === undefined ? a === b : samePoint(a, b);
const samePoints = (a: readonly Point[], b: readonly Point[]): boolean =>
  a.length === b.length && a.every((point, at) => sameMaybe(point, b[at]));

/** The child of a geometry that says `as`, put in, replaced or taken away. */
function withChild(geometry: XmlElement, as: string, child: XmlElement | undefined): XmlElement {
  const others = geometry.children.filter(
    (node) => typeof node === 'string' || node.attrs['as'] !== as,
  );
  return { ...geometry, children: child === undefined ? others : [...others, child] };
}

function shapeGeometry(geometry: XmlElement, before: Shape, now: Shape): XmlElement {
  const { otherSize } = now;
  const isSame =
    before.otherSize?.width === otherSize?.width && before.otherSize?.height === otherSize?.height;
  const placed = placedGeometry(geometry, before, now);
  if (isSame) return placed;
  const other =
    otherSize === undefined
      ? undefined
      : el('mxRectangle', {
          x: numbered(now.box.x),
          y: numbered(now.box.y),
          width: numbered(otherSize.width),
          height: numbered(otherSize.height),
          as: 'alternateBounds',
        });
  return withChild(placed, 'alternateBounds', other);
}
function placedGeometry(geometry: XmlElement, before: Shape, now: Shape): XmlElement {
  if (sameBox(before.box, now.box) && sameMaybe(before.placed, now.placed)) return geometry;
  const { x, y, width, height } = now.box;
  // What is still the same keeps all of its digits, and is not written where it was left out
  const sized = (name: 'width' | 'height', value: number): Record<string, string> =>
    tidy(before.box[name]) === tidy(value) ? {} : { [name]: numbered(value) };
  const size = { ...sized('width', width), ...sized('height', height) };
  const moved = (name: 'x' | 'y', value: number): Record<string, string> =>
    before.placed === undefined && tidy(before.box[name]) === tidy(value)
      ? {}
      : { [name]: numbered(value) };
  if (now.placed === undefined)
    return withAttrs(withChild(geometry, 'offset', undefined), {
      ...moved('x', x),
      ...moved('y', y),
      ...size,
      relative: undefined,
    });
  const at = { x: String(now.placed.x), y: String(now.placed.y), relative: '1' };
  return withChild(withAttrs(geometry, { ...size, ...at }), 'offset', pointAs({ x, y }, 'offset'));
}

function lineGeometry(geometry: XmlElement, before: Line, now: Line): XmlElement {
  let out = geometry;
  if (!samePoint(before.textAt, now.textAt))
    out = withAttrs(out, { x: String(now.textAt.x), y: String(now.textAt.y), relative: '1' });
  if (!samePoint(before.textBy, now.textBy))
    out = withChild(out, 'offset', pointAs(now.textBy, 'offset'));
  const ends: [string, End, End][] = [
    ['sourcePoint', before.from, now.from],
    ['targetPoint', before.to, now.to],
  ];
  out = ends
    .filter(([, was, is]) => !sameMaybe(was.point, is.point))
    .reduce((all, [as, , { point }]) => withChild(all, as, point && pointAs(point, as)), out);
  if (samePoints(before.via, now.via)) return out;
  return withChild(
    out,
    'points',
    now.via.length === 0
      ? undefined
      : el(
          'Array',
          { as: 'points' },
          now.via.map((point) => pointAs(point)),
        ),
  );
}

/** The space around a text: one key for all sides and one more for each, so they are written together. */
const insetChanges = (before: TextLook, now: TextLook): Entries =>
  JSON.stringify(before.inset) === JSON.stringify(now.inset)
    ? {}
    : {
        spacing: '0',
        spacingTop: numbered(now.inset.top),
        spacingRight: numbered(now.inset.right),
        spacingBottom: numbered(now.inset.bottom),
        spacingLeft: numbered(now.inset.left),
      };

function styleFor(style: string, before: Thing, now: Thing): string {
  if (before === now) return style;
  if (before.kind === 'layer' || now.kind === 'layer')
    return before.locked === now.locked
      ? style
      : patchStyle(style, { locked: now.locked ? '1' : undefined });
  const changes: Entries = {
    ...changesOf(entriesOf(before), entriesOf(now)),
    ...insetChanges(before.textLook, now.textLook),
    ...(before.kind === 'line' && now.kind === 'line' && before.route !== now.route
      ? { [STRAIGHT]: undefined }
      : {}),
  };
  if (before.kind !== 'shape' || now.kind !== 'shape' || before.shape === now.shape)
    return patchStyle(style, changes);
  // Another form: its name, and what the old form alone had, go
  const form = Object.fromEntries(parseStyle(styleOfNew(now.shape)));
  const gone = { [NAME]: undefined, shape: undefined, perimeter: undefined };
  const formed = patchStyle(style, {
    ...gone,
    ...form,
    ...changes,
    shape: changes['shape'] ?? form['shape'],
  });
  // What a new one of that form has says something else than this one, where that did not change
  const cell = withAttrs(before.kept?.cell ?? el('mxCell', { vertex: '1' }), { style: formed });
  const read = readCell({ cell, around: undefined });
  if (read.kind !== 'shape') return formed;
  return patchStyle(formed, changesOf(entriesOf(read), entriesOf(now)));
}

/** A cell alone has no place for a link or data: an `object` around it carries them, with its text and its id. */
function wrapped(cell: XmlElement, thing: Thing): XmlElement {
  const about = withAboutIn({}, {}, thing);
  if (Object.keys(about).length === 0) return cell;
  const inside = withAttrs(cell, { id: undefined, value: undefined });
  return el('object', { label: cell.attrs['value'] ?? '', ...about, id: thing.id }, [inside]);
}

/** A thing is never changed, only replaced: when the drawing is saved again, most of them are the same. */
const written = new WeakMap<Thing, XmlElement>();
export function elementOf(thing: Thing): XmlElement {
  const element = written.get(thing) ?? elementFor(thing);
  written.set(thing, element);
  return element;
}
function elementFor(thing: Thing): XmlElement {
  const kept = thing.kept ?? blank(thing);
  // Most of a large file is as it was: reading those cells again took half of the time of the first save
  const before = isAsRead(thing) ? thing : readCell(kept);
  let { cell } = kept;
  let style = styleFor(cell.attrs['style'] ?? '', before, thing);
  if (before !== thing && thing.kind === 'shape') style = withOwnColors(style, thing.look);
  const attrs: Record<string, string | undefined> = {};
  const owner: Record<string, string | undefined> = { id: thing.id };
  if (!sameLetters(before.text, thing.text)) {
    const said = textAsKept(kept, style, [before.text, thing.text]);
    ({ style } = said);
    owner[kept.around === undefined ? 'value' : 'label'] = said.value;
  }
  if (style !== (cell.attrs['style'] ?? '')) attrs['style'] = style;
  if (before.parent !== thing.parent) attrs['parent'] = thing.parent;
  if (before.hidden !== thing.hidden) attrs['visible'] = thing.hidden ? '0' : undefined;
  if (thing.kind === 'line') {
    attrs['source'] = thing.from.thing;
    attrs['target'] = thing.to.thing;
  }
  if (thing.kind === 'shape' && before.kind === 'shape' && before.collapsed !== thing.collapsed)
    attrs['collapsed'] = thing.collapsed ? '1' : undefined;
  cell = withAttrs(cell, kept.around === undefined ? { ...owner, ...attrs } : attrs);
  const geometry = geometryOf(cell) ?? el('mxGeometry', { as: 'geometry' });
  const moved =
    thing.kind === 'shape' && before.kind === 'shape'
      ? shapeGeometry(geometry, before, thing)
      : thing.kind === 'line' && before.kind === 'line'
        ? lineGeometry(geometry, before, thing)
        : geometry;
  if (moved !== geometry)
    cell = {
      ...cell,
      children: [...cell.children.filter((node) => node !== geometry), moved],
    };
  if (kept.around === undefined) return wrapped(cell, thing);
  const inside = kept.around.children.map((node) => (node === kept.cell ? cell : node));
  const { attrs: own } = withAttrs(kept.around, owner);
  return { ...kept.around, attrs: withAboutIn(own, before, thing), children: inside };
}

const onBase = (thing: Thing, base: ThingId): Thing =>
  thing.kind === 'layer' && thing.parent === undefined ? { ...thing, parent: base } : thing;

function pageElement(page: Page, shared: Pick<Diagram, 'kits' | 'styles' | 'fonts'>): XmlElement {
  const kept = page.kept ?? BLANK_PAGE;
  const known = new Set(page.things.map((thing) => thing.id));
  // Layers lie in one cell that is nothing itself. A page of our own has none until it is written
  const [top] = page.things;
  const hasTop =
    top?.kind === 'layer' &&
    top.parent === undefined &&
    page.things.some((thing) => thing.parent === top.id && thing.kind === 'layer');
  const base = known.has(sure(ThingId, '0')) ? newBase(known) : sure(ThingId, '0');
  const placed = asInFiles(page.things);
  const things = hasTop ? placed : placed.map((thing) => onBase(thing, base));
  const strange = strangeOf(page);
  const behind = (element: XmlElement | undefined): XmlNode[] => {
    const found = strange.get(element) ?? [];
    // Two copies of one thing come from the same cell
    strange.delete(element);
    return found.flatMap((one) => ['\n', one]);
  };
  const withExtras = (outermost: XmlElement): XmlElement =>
    withSharedIn(withPageIn(outermost, page, kept.model), shared);
  const rows: XmlNode[] = hasTop ? [] : ['\n', withExtras(el('mxCell', { id: base }))];
  rows.push(...behind(undefined));
  // A line of the file for each thing: what changed can be seen in a version control system
  things.forEach((thing) => {
    const element = elementOf(thing);
    rows.push('\n', hasTop && thing === top ? withExtras(element) : element);
    if (thing.kept !== undefined) rows.push(...behind(thing.kept.around ?? thing.kept.cell));
  });
  const root = el('root', kept.root?.attrs ?? {}, rows);
  const model = withAttrs(
    {
      ...kept.model,
      children: replaced(elementsOf(kept.model), kept.root, root),
    },
    {
      ...((kept.model.attrs['grid'] !== '0') === page.grid ? {} : { grid: page.grid ? '1' : '0' }),
      ...(Number(kept.model.attrs['gridSize'] ?? 10) === page.gridSize
        ? {}
        : { gridSize: numbered(page.gridSize) }),
      ...(colorOf(kept.model.attrs['background']) === page.background
        ? {}
        : { background: page.background }),
      ...((kept.model.attrs['math'] === '1') === (page.math === true)
        ? {}
        : { math: page.math === true ? '1' : '0' }),
      ...sheetsAs(kept.model, page),
      ...sizeAs(page.slide),
    },
  );
  const inside = replaced(elementsOf(kept.page), kept.model, model);
  return withAttrs(el('diagram', kept.page.attrs, inside), { id: page.id, name: page.name });
}
/** The drawing as the text of a `.drawio` file, in its plain form. */
export function writeDrawio(diagram: Diagram): string {
  const file = diagram.kept ?? el('mxfile', { host: 'meguri' });
  const inside = elementsOf(file);
  const others = inside.filter((node) => node.name !== 'diagram');
  const first = inside.findIndex((node) => node.name === 'diagram');
  const ahead = first === -1 ? 0 : first;
  return writeXml(
    withAttrs(
      {
        ...file,
        children: [
          ...others.slice(0, ahead),
          ...diagram.pages.map((page, i) => pageElement(page, i === 0 ? diagram : {})),
          ...others.slice(ahead),
        ],
      },
      file.attrs['pages'] === undefined ? {} : { pages: String(diagram.pages.length) },
    ),
  );
}
