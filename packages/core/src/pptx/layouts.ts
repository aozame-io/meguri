/** The layouts in a PowerPoint file. They are those of the editor, so that slides are added there as they are here. */
import { newSlide, SLIDE_LAYOUTS, type SlideLayout } from '../editor/slides';
import { dressed } from '../editor/theming';
import type { XmlElement } from '../file/xml';
import type { Page, Shape } from '../model';
import type { Slide, Slot } from '../slide';
import type { Styles } from '../style';
import { themeOf, type SlideTheme } from '../theme';
import { colorOf, emu, filled, points, SCHEME, x } from './parts';
import { textShape } from './shapes';

export type SlideNames = {
  readonly layouts: Readonly<Record<SlideLayout, string>>;
  /** What an empty place says. */
  readonly prompts: Readonly<Record<Slot, string>>;
};
export const NAMES: SlideNames = {
  layouts: {
    cover: 'Title slide',
    section: 'Section',
    content: 'Title and text',
    columns: 'Two columns',
    title: 'Title only',
    statement: 'One sentence',
    blank: 'Blank',
  },
  prompts: { title: 'Add a title', subtitle: 'Add a subtitle', body: 'Add text' },
};
/** What PowerPoint calls them. It has no name for one sentence. */
const KINDS: Readonly<Record<SlideLayout, string | undefined>> = {
  cover: 'title',
  section: 'secHead',
  content: 'obj',
  columns: 'twoObj',
  title: 'titleOnly',
  statement: undefined,
  blank: 'blank',
};
type LayoutPlace = {
  readonly shape: Shape;
  /** The mark by which a shape on a slide belongs to this place. */
  readonly holder: XmlElement;
};
export type LayoutPage = {
  readonly layout: SlideLayout;
  readonly page: Page;
  readonly places: readonly LayoutPlace[];
};

const slotted = ({ things }: Page): Shape[] =>
  things.flatMap((thing) => (thing.kind === 'shape' && thing.slot !== undefined ? [thing] : []));

function holderFor(layout: SlideLayout, slot: Slot | undefined, at: number): XmlElement {
  if (slot === 'title') return x('p:ph', { type: layout === 'cover' ? 'ctrTitle' : 'title' });
  return x('p:ph', { type: slot === 'subtitle' ? 'subTitle' : 'body', idx: at });
}
export const layoutPages = (slide: Slide, styles: Styles | undefined): LayoutPage[] =>
  SLIDE_LAYOUTS.map((layout) => {
    const page = dressed(newSlide(layout, slide, layout), styles);
    const places = slotted(page).map((shape, at) => ({
      shape,
      holder: holderFor(layout, shape.slot, at),
    }));
    return { layout, page, places };
  });

const awayFrom = (a: Shape, b: Shape): number =>
  Math.abs(a.box.x - b.box.x) +
  Math.abs(a.box.y - b.box.y) +
  Math.abs(a.box.width - b.box.width) +
  Math.abs(a.box.height - b.box.height);

/** The layout that a slide looks most like, and which of its shapes are at the places of that. */
export function layoutFor(
  page: Page,
  layouts: readonly LayoutPage[],
): { readonly at: number; readonly holders: ReadonlyMap<string, XmlElement> } {
  const shapes = slotted(page);
  const tried = layouts.map(({ places }, at) => {
    const free = [...shapes];
    let far = 0;
    const holders = new Map(
      places.flatMap(({ shape, holder }): [string, XmlElement][] => {
        const found = free.findIndex(({ slot }) => slot === shape.slot);
        const [one] = found === -1 ? [] : free.splice(found, 1);
        if (one === undefined) return [];
        far += awayFrom(one, shape);
        return [[one.id, holder]];
      }),
    );
    // First that each text has a place and each place a text, and then where they are
    const missed = free.length + places.length - holders.size;
    return { at, holders, score: missed * 1e6 + far };
  });
  return tried.reduce((best, one) => (one.score < best.score ? one : best));
}

export const NAMESPACES = {
  'xmlns:a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
  'xmlns:r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  'xmlns:p': 'http://schemas.openxmlformats.org/presentationml/2006/main',
};
/** All that is on a slide, a layout or a master. */
export const treeOf = (things: readonly XmlElement[], background?: XmlElement): XmlElement =>
  x(
    'p:cSld',
    {},
    background,
    x(
      'p:spTree',
      {},
      x('p:nvGrpSpPr', {}, x('p:cNvPr', { id: 1, name: '' }), x('p:cNvGrpSpPr'), x('p:nvPr')),
      x('p:grpSpPr'),
      ...things,
    ),
  );
export const FOLLOWS = x('p:clrMapOvr', {}, x('a:masterClrMapping'));

/** The paper of a slide, where it is not that of the master. */
export function paperOf(color: string, theme: SlideTheme | undefined): XmlElement | undefined {
  if (color === theme?.colors.paper) return undefined;
  const isAccent = color === theme?.colors.accent1;
  const paint = isAccent ? x('a:schemeClr', { val: SCHEME.accent1 }) : colorOf(color);
  return x('p:bg', {}, x('p:bgPr', {}, filled(paint), x('a:effectLst')));
}

function placeShapes(
  places: readonly LayoutPlace[],
  { prompts }: SlideNames,
  styles: Styles | undefined,
): XmlElement[] {
  // Texts are not measured here, as they are only prompts
  const theme = themeOf(styles);
  return places.map(({ shape, holder }, at) => {
    const said = prompts[shape.slot ?? 'body'];
    return textShape(
      { theme },
      { id: at + 2, name: said },
      {
        box: shape.box,
        written: {
          text: [{ text: said }],
          look: shape.textLook,
          inset: shape.textLook.inset,
          isTitle: shape.slot === 'title',
        },
        lettering: { theme, style: shape.styled?.color },
        holder,
      },
    );
  });
}

export const layoutFile = (
  { layout, page, places }: LayoutPage,
  names: SlideNames,
  styles: Styles | undefined,
): XmlElement =>
  x(
    'p:sldLayout',
    { ...NAMESPACES, type: KINDS[layout], preserve: true },
    withName(
      treeOf(
        placeShapes(places, names, styles),
        paperOf(page.background ?? '#ffffff', themeOf(styles)),
      ),
      names.layouts[layout],
    ),
    FOLLOWS,
  );
const withName = (tree: XmlElement, name: string): XmlElement => ({ ...tree, attrs: { name } });

/** How texts look that say nothing of it: the ones that are written in PowerPoint into new shapes. */
function textStyles(theme: SlideTheme | undefined, places: readonly LayoutPlace[]): XmlElement {
  const sizeOf = (slot: Slot): number =>
    points(places.find(({ shape }) => shape.slot === slot)?.shape.textLook.size ?? 24);
  const style = (
    name: 'p:titleStyle' | 'p:bodyStyle' | 'p:otherStyle',
    size: number,
    font: 'mj' | 'mn',
  ): XmlElement => {
    const isTitle = name === 'p:titleStyle';
    const level = (at: number): XmlElement =>
      x(
        `a:lvl${String(at + 1)}pPr`,
        { marL: emu(at * 36), indent: 0, algn: 'l' },
        x('a:buNone'),
        x(
          'a:defRPr',
          { sz: size, b: isTitle },
          x(
            'a:solidFill',
            {},
            x('a:schemeClr', { val: isTitle && theme !== undefined ? 'tx2' : 'tx1' }),
          ),
          x('a:latin', { typeface: `+${font}-lt` }),
          x('a:ea', { typeface: `+${font}-ea` }),
          x('a:cs', { typeface: `+${font}-cs` }),
        ),
      );
    return x(name, {}, ...Array.from({ length: isTitle ? 1 : 9 }, (_, at) => level(at)));
  };
  return x(
    'p:txStyles',
    {},
    style('p:titleStyle', sizeOf('title'), 'mj'),
    style('p:bodyStyle', sizeOf('body'), 'mn'),
    style('p:otherStyle', 1800, 'mn'),
  );
}

export const COLOR_MAP = {
  bg1: 'lt1',
  tx1: 'dk1',
  bg2: 'lt2',
  tx2: 'dk2',
  accent1: 'accent1',
  accent2: 'accent2',
  accent3: 'accent3',
  accent4: 'accent4',
  accent5: 'accent5',
  accent6: 'accent6',
  hlink: 'hlink',
  folHlink: 'folHlink',
};
/** What all layouts have in common. `ids` are the names of their files among the relations of this one. */
export function masterFile(
  layouts: readonly LayoutPage[],
  ids: readonly string[],
  names: SlideNames,
  styles: Styles | undefined,
): XmlElement {
  const places = layouts.find(({ layout }) => layout === 'content')?.places ?? [];
  const paper = x(
    'p:bg',
    {},
    x('p:bgPr', {}, filled(x('a:schemeClr', { val: 'bg1' })), x('a:effectLst')),
  );
  return x(
    'p:sldMaster',
    NAMESPACES,
    treeOf(placeShapes(places, names, styles), paper),
    x('p:clrMap', COLOR_MAP),
    x(
      'p:sldLayoutIdLst',
      {},
      ...ids.map((id, at) => x('p:sldLayoutId', { id: FIRST_ID + 1 + at, 'r:id': id })),
    ),
    textStyles(themeOf(styles), places),
  );
}
/** The numbers of masters and layouts begin there. */
export const FIRST_ID = 2_147_483_648;
