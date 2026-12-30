/**
 * Opens PowerPoint files. They are only read: the drawing is then one of our own form, with a slide for each of theirs, on
 * which shapes, lines, tables and charts can be changed like all others.
 */
import { type Color, ThingId, sure } from '../brands';
import { DiagramError } from '../file/error';
import { newShape } from '../file/fresh';
import { textIn, XmlError, type XmlElement } from '../file/xml';
import { newLayer, newPage, type Diagram, type Page, type Thing } from '../model';
import { SLIDE_SIZES, soundSlide, type Slide } from '../slide';
import { NO_STYLES } from '../style';
import { THEMES, withTheme, type SlideTheme } from '../theme';
import { ofType, partsIn, type Parts } from '../visio/parts';
import { deckTheme, stylesBy, type DeckTheme } from './deckColors';
import { fillBy, fillIn, type Filling } from './deckLooks';
import { loader, treeIn, type DeckPart, type DeckWork, type Loader } from './deckPart';
import { slideSpace } from './deckSpace';
import { thingsFrom } from './deckThings';
import { entrancesIn } from './deckTiming';
import { allIn, bare, deepIn, into, isOn, pixels } from './deckXml';
import { COLOR_MAP } from './layouts';

const NAMES = {
  paper: 'Paper',
  ink: 'Text',
  title: 'Title',
  accent1: 'Accent 1',
  accent2: 'Accent 2',
  accent3: 'Accent 3',
  accent4: 'Accent 4',
};

/** A slide with what lies behind it. */
type Layers = {
  readonly slide: DeckPart;
  readonly layout: DeckPart | undefined;
  readonly master: DeckPart | undefined;
  readonly theme: XmlElement | undefined;
  readonly map: Readonly<Record<string, string>>;
};
async function layersOf(slide: DeckPart, load: Loader): Promise<Layers> {
  const layout = await load(slide.leads('slideLayout'));
  const master = await load(layout?.leads('slideMaster'));
  const theme = await load(master?.leads('theme'));
  const own = [slide, layout]
    .map((part) => into(part?.root, 'clrMapOvr', 'overrideClrMapping')?.attrs)
    .find((attrs) => attrs !== undefined);
  const map = own ?? into(master?.root, 'clrMap')?.attrs ?? COLOR_MAP;
  return { slide, layout, master, theme: theme?.root, map };
}

/** The colors and fonts of the file as a theme of ours. The titles have the color that the master gives them. */
function themeFor({ theme: file, map, master }: Layers): SlideTheme {
  const { inkIn, font } = deckTheme(file, map);
  const named = (name: string): Color | undefined =>
    inkIn({
      name: '',
      attrs: {},
      children: [{ name: 'schemeClr', attrs: { val: name }, children: [] }],
    })?.color;
  const usual = THEMES.plain;
  const title = into(master?.root, 'txStyles', 'titleStyle', 'lvl1pPr', 'defRPr', 'solidFill');
  const ink = named('tx1') ?? usual.colors.ink;
  return {
    colors: {
      paper: named('bg1') ?? usual.colors.paper,
      ink,
      title: inkIn(title)?.color ?? ink,
      accent1: named('accent1') ?? usual.colors.accent1,
      accent2: named('accent2') ?? usual.colors.accent2,
      accent3: named('accent3') ?? usual.colors.accent3,
      accent4: named('accent4') ?? usual.colors.accent4,
    },
    fonts: { title: font('+mj-lt') ?? usual.fonts.title, body: font('+mn-lt') ?? usual.fonts.body },
  };
}

/** What the slide lies on: its own paper, or that of its layout or master. */
function paperIn(parts: readonly DeckPart[], theme: DeckTheme, painter: DeckWork['painter']) {
  const part = parts.find(({ root }) => into(root, 'cSld', 'bg') !== undefined);
  const paper = into(part?.root, 'cSld', 'bg');
  const asked = into(paper, 'bgRef');
  const filling: Filling | undefined =
    fillIn(into(paper, 'bgPr'), painter) ??
    // The numbers of papers begin at 1001
    fillBy(asked, { ...painter, fills: theme.papers });
  return { part, filling };
}

type Deck = {
  readonly size: Slide;
  readonly theme: SlideTheme;
  readonly usual: XmlElement | undefined;
  readonly tableStyles: XmlElement | undefined;
  readonly pageOf: DeckWork['pageOf'];
};
const isShown = (part: DeckPart | undefined): boolean =>
  part === undefined || isOn(part.root.attrs['showMasterSp'] ?? '1');

function pageFrom(layers: Layers, deck: Deck, at: number): Page {
  const { slide, layout, master, map } = layers;
  const theme = deckTheme(layers.theme, map);
  const { inkIn, fills, lines, effects } = theme;
  const painter = { inkIn, fills, lines, effects, styleOf: stylesBy(deck.theme, map) };
  const behind = [layout, master].filter((part) => part !== undefined);
  const workFor = (part: DeckPart, prefix: string, places: readonly DeckPart[]): DeckWork => ({
    part,
    painter,
    theme,
    behind: places,
    master,
    usual: deck.usual,
    tableStyles: deck.tableStyles,
    prefix,
    pageOf: deck.pageOf,
  });
  const space = slideSpace(deck.size);
  const back = { ...newLayer(sure(ThingId, 'back')), locked: true };
  const { part, filling } = paperIn([slide, ...behind], theme, painter);
  const picture = part?.pictures.get(into(filling?.blip, 'blip')?.attrs['r:embed'] ?? '');
  const paper = newShape(picture === undefined ? 'rectangle' : 'image', back.id, {
    x: 0,
    y: 0,
    ...deck.size,
  });
  // A page has one color. Paper that shows more than that is a shape behind all others
  const isPlain =
    picture === undefined &&
    filling?.look.paints === undefined &&
    filling?.look.gradient === undefined;
  const papers: Thing[] = isPlain
    ? []
    : [
        {
          ...paper,
          id: sure(ThingId, 'paper'),
          ...(picture === undefined ? {} : { image: picture, fit: 'cover' as const }),
          look: { ...paper.look, ...filling?.look, stroke: undefined },
        },
      ];
  const drawnOn = [
    ...(isShown(slide) && isShown(layout) && master !== undefined
      ? [{ one: master, of: 'm' }]
      : []),
    ...(isShown(slide) && layout !== undefined ? [{ one: layout, of: 'l' }] : []),
  ];
  const under = [
    ...papers,
    ...drawnOn.flatMap(
      ({ one, of }) => thingsFrom(workFor(one, of, []), back.id, space, true).things,
    ),
  ];
  const layer = newLayer(sure(ThingId, 'layer'));
  const { things, ids } = thingsFrom(workFor(slide, 's', behind), layer.id, space, false);
  const entrances = new Map(
    [...entrancesIn(slide.root)].flatMap(([number, entrance]) => {
      const id = ids.get(number);
      return id === undefined ? [] : [[id, entrance] as const];
    }),
  );
  const coming = things.flatMap((thing): Thing[] => {
    const enters = entrances.get(thing.id);
    return [enters === undefined ? thing : { ...thing, enters }];
  });
  return {
    ...newPage(`Slide ${String(at + 1)}`),
    grid: false,
    slide: deck.size,
    background: filling?.look.fill ?? (papers.length > 0 ? undefined : deck.theme.colors.paper),
    things: [...(under.length === 0 ? [] : [back, ...under]), layer, ...coming],
  };
}

/** What the speaker wrote, a line for each paragraph. */
async function notesOf(slide: DeckPart, load: Loader): Promise<string> {
  const notes = await load(slide.leads('notesSlide'));
  if (notes === undefined) return '';
  const place = deepIn(treeIn(notes), 'sp').find(
    (shape) => into(shape, 'nvSpPr', 'nvPr', 'ph')?.attrs['type'] === 'body',
  );
  return allIn(into(place, 'txBody'), 'p')
    .map((line) =>
      allIn(line)
        .map((one) => {
          const said = into(one, 't');
          return one.name === 'br' ? '\n' : said === undefined ? '' : textIn(said);
        })
        .join(''),
    )
    .join('\n')
    .trimEnd();
}

async function read(parts: Parts, main: string): Promise<Diagram> {
  const file = await parts.xml(main);
  const deck = file && bare(file);
  if (deck?.name !== 'presentation') throw new DiagramError('an archive without slides in it');
  const pointers = await parts.pointers(main);
  const { cx, cy } = into(deck, 'sldSz')?.attrs ?? {};
  const size = soundSlide({
    width: Math.round(pixels(cx) ?? SLIDE_SIZES.wide.width),
    height: Math.round(pixels(cy) ?? SLIDE_SIZES.wide.height),
  });
  const listed = allIn(into(deck, 'sldIdLst'), 'sldId').flatMap(({ attrs }, at) => {
    const name = pointers.get(attrs['r:id'] ?? '')?.to;
    return name === undefined ? [] : [{ name, id: `slide-${attrs['id'] ?? String(at)}` }];
  });
  const load = loader(parts);
  const slides = await Promise.all(
    listed.map(async ({ name, id }) => {
      const slide = await load(name);
      return (
        slide && { id, layers: await layersOf(slide, load), notes: await notesOf(slide, load) }
      );
    }),
  );
  const known = slides.filter((one) => one !== undefined);
  const [first] = known;
  const theme = first === undefined ? THEMES.plain : themeFor(first.layers);
  const [styles] = ofType(pointers, 'tableStyles');
  const looks = styles === undefined ? undefined : await parts.xml(styles);
  const work: Deck = {
    size,
    theme,
    usual: into(deck, 'defaultTextStyle'),
    tableStyles: looks && bare(looks),
    pageOf: (name) => listed.find((one) => one.name === name)?.id,
  };
  const pages = known.map(({ id, layers, notes }, at): Page =>
    Object.assign(pageFrom(layers, work, at), notes === '' ? { id } : { id, notes }),
  );
  const empty = { ...newPage('Slide 1'), grid: false, slide: size };
  return {
    pages: pages.length === 0 ? [empty] : pages,
    styles: withTheme(NO_STYLES, theme, NAMES),
    kept: undefined,
    format: 'json',
  };
}

/** Reads a PowerPoint file. Throws a `DiagramError` when it is something else, or damaged. */
export async function readPptx(file: Uint8Array<ArrayBuffer>): Promise<Diagram> {
  try {
    const parts = partsIn(file);
    const [main = ''] = ofType(await parts.pointers(''), 'officeDocument');
    return await read(parts, main);
  } catch (error) {
    if (error instanceof DiagramError) throw error;
    throw new DiagramError(error instanceof XmlError ? error.message : 'the slides are damaged', {
      cause: error,
    });
  }
}
