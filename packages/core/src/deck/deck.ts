/** Slides from a talk that is written in Markdown: each part gets a place, and letters that have room there. */
import { PageId, sure } from '../brands';
import { withShown } from '../draw/shown';
import { lettersHere, type Measure } from '../draw/text';
import { inserted } from '../editor/edits';
import { layerOf } from '../editor/layers';
import { newSlide, type SlideLayout } from '../editor/slides';
import { dressed, inColor } from '../editor/theming';
import { DiagramError } from '../file/error';
import { plain, type Diagram, type Page, type RichText, type Shape, type Thing } from '../model';
import { loadLate } from '../more/later';
import { loadPlant } from '../plant/later';
import { BELOW_TITLE, boxOn, SLIDE_SIZES } from '../slide';
import { NO_STYLES } from '../style';
import { THEMES, themeOf, withTheme, type ThemeColor } from '../theme';
import { sizeFor, textShape, type Found, type Work } from './letters';
import { outlineOf, type Part, type Said, type Told } from './outline';
import { withPlainIds } from './plainIds';
import { GAP, stacked } from './stacked';

export type DeckOptions = {
  readonly measure?: Measure | undefined;
  /** The drawing that the slides come into. They can show its pages, and have its theme. */
  readonly into?: Diagram | undefined;
  /** Finds what is not in the drawing. Nothing where there is no such file. */
  readonly find?: ((address: string) => Promise<Found | undefined>) | undefined;
  /** What the colors of the theme are called. */
  readonly names?: Readonly<Record<ThemeColor, string>> | undefined;
};
const NAMES: Readonly<Record<ThemeColor, string>> = {
  paper: 'Paper',
  ink: 'Text',
  title: 'Title',
  accent1: 'Accent 1',
  accent2: 'Accent 2',
  accent3: 'Accent 3',
  accent4: 'Accent 4',
};

const isShort = ({ parts, columns }: Told): boolean =>
  columns.length === 0 &&
  parts.every(
    (part) =>
      part.kind === 'text' && part.lines <= 2 && part.text.every(({ list }) => list === undefined),
  );
function layoutOf(told: Told, at: number): SlideLayout {
  if (told.level === 1 && isShort(told)) return at === 0 ? 'cover' : 'section';
  if (told.level === undefined && isShort(told)) return 'statement';
  if (told.parts.length === 0 && told.columns.length === 0) return 'statement';
  return told.title.length === 0 ? 'blank' : 'title';
}
/** Without the room above its first line, where nothing is above it. */
const begun = (text: RichText): RichText => {
  const end = text.findIndex(({ text: said }) => said.includes('\n'));
  return text.map((run, i) => (end === -1 || i < end ? { ...run, above: undefined } : run));
};
const isSaid = (part: Part): part is Said => part.kind === 'text';

function slideOf(told: Told, at: number, work: Work): Page {
  const { slide, measure } = work;
  const layout = layoutOf(told, at);
  const name = plain(told.title).trim();
  const base = newSlide(name === '' ? `Slide ${String(at + 1)}` : name, slide, layout);
  const said = begun(told.parts.find(isSaid)?.text ?? []);
  const isAlone = layout !== 'title' && layout !== 'blank';
  const things = base.things.flatMap((thing): Thing[] => {
    if (thing.kind !== 'shape') return [thing];
    const text = thing.slot === 'title' ? (told.level === undefined ? said : told.title) : said;
    if (text.length === 0) return [];
    const { size } = thing.textLook;
    const sizes = Array.from({ length: 12 }, (_, i) => Math.round(size * (1 - i / 18)));
    const shape = { ...thing, text };
    return [
      {
        ...shape,
        textLook: { ...thing.textLook, size: sizeFor(shape, thing.box, measure, sizes) },
      },
    ];
  });
  const page: Page = { ...base, things, notes: told.notes };
  if (isAlone) return page;
  const below = boxOn(slide, BELOW_TITLE);
  const top = boxOn(slide, [0.07, 0.07, 0.86, 0.84]);
  const box = layout === 'blank' ? top : below;
  if (told.columns.length === 0) return stacked(page, told.parts, box, work, 'body');
  // What stands above the columns goes over all of their width
  const lead = told.parts.length === 0 ? 0 : Math.round(box.height * 0.22);
  const upper =
    lead === 0 ? page : stacked(page, told.parts, { ...box, height: lead - GAP }, work, 'body');
  const count = told.columns.length;
  const gap = 2 * GAP;
  const width = (box.width - gap * (count - 1)) / count;
  return told.columns.reduce((now, { title, parts }, i) => {
    const place = { x: box.x + i * (width + gap), y: box.y + lead, width, height: 52 };
    const head = textShape(layerOf(now, undefined), title, undefined);
    const bold: Shape = {
      ...head,
      box: place,
      textLook: { ...head.textLook, bold: true, valign: 'middle', size: 28 },
    };
    const heading = inColor(bold, 'color', 'accent1', work.theme);
    const size = sizeFor(heading, place, measure);
    const rest = { ...place, y: place.y + 60, height: box.height - lead - 60 };
    const headed = { ...heading, textLook: { ...heading.textLook, size } };
    return stacked(inserted(now, [headed]), parts, rest, work, 'body');
  }, upper);
}

const joined = (name: string): string =>
  name
    .trim()
    .replaceAll(/[\s-]+/gu, '-')
    .toLowerCase();
/** The page with this id or name. An address in Markdown has no spaces, so `Page-1` is “Page 1” too. */
export const pageNamed = (pages: readonly Page[], wanted: string): Page | undefined =>
  pages.find(({ id, name }) => id === wanted || name === wanted) ??
  pages.find(({ name }) => joined(name) === joined(wanted));
function decoded(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
const partsIn = ({ parts, columns }: Told): Part[] => [
  ...parts,
  ...columns.flatMap((column) => column.parts),
];
const picturesOf = (told: Told): string[] =>
  partsIn(told).flatMap((part) => (part.kind === 'picture' ? [part.address] : []));
const hasDiagram = (told: Told): boolean => partsIn(told).some(({ kind }) => kind === 'diagram');

const isThemeName = (name: string): name is keyof typeof THEMES => Object.hasOwn(THEMES, name);

/**
 * A talk that is written in Markdown as slides, with the pages from elsewhere that they show behind them. Throws a
 * `DiagramError` when a picture is not found, or a diagram cannot be read.
 */
export async function readDeck(text: string, options: DeckOptions = {}): Promise<Diagram> {
  const { into, find, measure = lettersHere(), names = NAMES } = options;
  const { settings, slides } = outlineOf(text);
  if (slides.length === 0) throw new DiagramError('there is nothing in the text for a slide');
  if (slides.some(hasDiagram)) await Promise.all([loadPlant(), loadLate()]);
  const known = (into?.pages ?? []).filter(({ slide }) => slide === undefined);
  const addresses = [...new Set(slides.flatMap(picturesOf))];
  const found = new Map(
    await Promise.all(
      addresses.map(async (address): Promise<[string, Found]> => {
        const page = address.startsWith('#')
          ? pageNamed(known, decoded(address.slice(1)))
          : undefined;
        const one = page === undefined ? await find?.(address) : { page };
        if (one !== undefined) return [address, one];
        const all = known.map(({ name }) => `#${name}`).join(', ');
        throw new DiagramError(
          `there is no picture or page “${decoded(address)}”${all === '' ? '' : `. Pages are ${all}`}`,
        );
      }),
    ),
  );
  const asked = settings.get('theme') ?? '';
  const theme = isThemeName(asked) ? THEMES[asked] : (themeOf(into?.styles) ?? THEMES.plain);
  const styles = withTheme(into?.styles ?? NO_STYLES, theme, names);
  const slide = settings.get('size') === '4:3' ? SLIDE_SIZES.standard : SLIDE_SIZES.wide;
  const work: Work = { slide, theme, measure, found };
  const pages = slides.map((told, i) =>
    withPlainIds(dressed(slideOf(told, i, work), styles), sure(PageId, `slide-${String(i + 1)}`)),
  );
  const brought = [...found.values()].flatMap((one) =>
    'page' in one && !known.includes(one.page) ? [one.page] : [],
  );
  return withShown({ pages: [...pages, ...new Set(brought)], styles, kept: undefined });
}
