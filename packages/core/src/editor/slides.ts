/** Slides: pages of a fixed size, what they begin with, and their order. */
import { type Color, NO_THING, type PageId, type ThingId } from '../brands';
import { newShape } from '../file/fresh';
import { newPage, plain, type Diagram, type Page, type Shape, type TextLook } from '../model';
import { BELOW_TITLE, boxOn, SLIDE_SIZES, type Part, type Slide, type Slot } from '../slide';
import { chartCommands } from './charting';
import type { Editor } from './editor';
import { inserted, moved, removed } from './edits';
import { enteringCommands } from './entering';
import { layerOf } from './layers';
import { filled } from './slideRoom';
import { dressed, isOfTheme } from './theming';

export const SLIDE_LAYOUTS = [
  'cover',
  'section',
  'content',
  'columns',
  'title',
  'statement',
  'blank',
] as const;
export type SlideLayout = (typeof SLIDE_LAYOUTS)[number];

type Place = { readonly slot: Slot; readonly on: Part } & Pick<
  TextLook,
  'size' | 'bold' | 'align' | 'valign'
>;

const LEFT = 0.07;
const WIDE = 1 - 2 * LEFT;
const HALF = 0.415;
const heading: Place = {
  slot: 'title',
  on: [LEFT, 0.07, WIDE, 0.14],
  size: 44,
  bold: true,
  align: 'left',
  valign: 'middle',
};
const body = (on: Part): Place => ({
  slot: 'body',
  on,
  size: 28,
  bold: false,
  align: 'left',
  valign: 'top',
});
const PLACES: Readonly<Record<SlideLayout, readonly Place[]>> = {
  cover: [
    { ...heading, on: [LEFT, 0.24, WIDE, 0.3], size: 72, valign: 'bottom' },
    { ...body([LEFT, 0.57, WIDE, 0.16]), slot: 'subtitle', size: 32 },
  ],
  section: [
    { ...heading, on: [LEFT, 0.36, WIDE, 0.2], size: 60, valign: 'bottom' },
    { ...body([LEFT, 0.58, WIDE, 0.12]), slot: 'subtitle' },
  ],
  content: [heading, body(BELOW_TITLE)],
  columns: [heading, body([LEFT, 0.25, HALF, 0.66]), body([1 - LEFT - HALF, 0.25, HALF, 0.66])],
  title: [heading],
  statement: [
    { ...heading, on: [0.12, 0.25, 0.76, 0.5], size: 60, align: 'center', valign: 'middle' },
  ],
  blank: [],
};

/** Letters go by the height: on a narrow slide they are as large as on a wide one. */
const LETTERS = SLIDE_SIZES.wide.height;
const ROOM = 6;
const lookAt = (slide: Slide, { size, bold, align, valign }: Place): Partial<TextLook> => ({
  size: Math.round((size * slide.height) / LETTERS),
  bold,
  align,
  valign,
});

function placeholder(slide: Slide, layer: ThingId, place: Place): Shape {
  const shape = newShape('text', layer, boxOn(slide, place.on));
  return {
    ...shape,
    slot: place.slot,
    textLook: {
      ...shape.textLook,
      ...lookAt(slide, place),
      wraps: true,
      inset: { top: ROOM, right: ROOM, bottom: ROOM, left: ROOM },
    },
  };
}

/** A new slide with places for its texts. */
export function newSlide(
  name: string,
  slide: Slide,
  layout: SlideLayout,
  background?: Color,
): Page {
  const page = { ...newPage(name), grid: false, background, slide };
  const layer = layerOf(page, undefined);
  return inserted(
    page,
    PLACES[layout].map((place) => placeholder(slide, layer, place)),
  );
}

const slotsOn = (page: Page): Shape[] =>
  page.things.flatMap((thing) =>
    thing.kind === 'shape' && thing.slot !== undefined ? [thing] : [],
  );

/** The slide with its texts at the places of another layout. What has none there stays, unless it is empty. */
function inLayout(page: Page, slide: Slide, layout: SlideLayout): Page {
  const free = slotsOn(page);
  const layer = layerOf(page, undefined);
  const pairs = PLACES[layout].map((place) => {
    const at = free.findIndex(({ slot }) => slot === place.slot);
    return { place, shape: at === -1 ? undefined : free.splice(at, 1)[0] };
  });
  // A subtitle is the text of another layout, and the other way round
  const settled = pairs.map(({ place, shape }) => {
    const at =
      shape !== undefined || place.slot === 'title'
        ? -1
        : free.findIndex(({ slot }) => slot !== 'title');
    return { place, shape: shape ?? (at === -1 ? undefined : free.splice(at, 1)[0]) };
  });
  const found = new Map(
    settled.flatMap(({ place, shape }): [string, Shape][] =>
      shape === undefined
        ? []
        : [
            [
              shape.id,
              {
                ...shape,
                slot: place.slot,
                box: boxOn(slide, place.on),
                rotation: 0,
                textLook: { ...shape.textLook, ...lookAt(slide, place) },
              },
            ],
          ],
    ),
  );
  const empty = free.filter(({ text }) => plain(text).trim() === '').map(({ id }) => id);
  const next = { ...page, things: page.things.map((thing) => found.get(thing.id) ?? thing) };
  return inserted(
    empty.length === 0 ? next : removed(next, empty),
    settled.flatMap(({ place, shape }) =>
      shape === undefined ? [placeholder(slide, layer, place)] : [],
    ),
  );
}

/** Another size for all slides. What is on them stays as large as it is, around the same middle. */
function resizedSlides(diagram: Diagram, size: Slide): Diagram {
  return {
    ...diagram,
    pages: diagram.pages.map((page) => {
      const { slide } = page;
      if (slide === undefined || (slide.width === size.width && slide.height === size.height))
        return page;
      const by = { x: (size.width - slide.width) / 2, y: (size.height - slide.height) / 2 };
      const layers = new Set(
        page.things.filter(({ kind }) => kind === 'layer').map(({ id }) => id),
      );
      const ids = page.things.flatMap(({ id, parent }) =>
        layers.has(parent ?? NO_THING) && !layers.has(id) ? [id] : [],
      );
      return { ...moved(page, ids, by), slide: size };
    }),
  };
}

export const hasSlides = ({ pages }: Diagram): boolean => pages.some((page) => isSlide(page));
const isSlide = ({ slide }: Page): boolean => slide !== undefined;
const isUntouched = ({ things }: Page): boolean => things.every(({ kind }) => kind === 'layer');

export function slideCommands(editor: Editor, fit: () => void) {
  /** The slide that a new one is like: the one that is shown, or the nearest before it. */
  const model = (): Page | undefined => {
    const { pages } = editor.diagram();
    return pages.slice(0, editor.place() + 1).findLast(isSlide) ?? pages.find(isSlide);
  };
  /** Shows a page, and all of it when it is not as large as the one before. */
  const openPage = (id: string): void => {
    const { slide } = editor.page();
    editor.showPage(id);
    const now = editor.page().slide;
    if (now?.width !== slide?.width || now?.height !== slide?.height) fit();
  };
  return {
    ...chartCommands(editor),
    ...enteringCommands(editor),
    openPage,
    hasSlides: (): boolean => hasSlides(editor.diagram()),
    /** Puts a slide behind the page that is shown, and shows it. An empty drawing becomes that slide. */
    addSlide(name: string, layout: SlideLayout = 'content'): void {
      const like = model();
      const { pages, styles } = editor.diagram();
      // A theme says itself what the paper is, and other colors of it are for other layouts
      const background = isOfTheme(like?.background, styles) ? undefined : like?.background;
      const next = dressed(
        newSlide(name, like?.slide ?? SLIDE_SIZES.wide, layout, background),
        styles,
      );
      const isFirst = pages.length === 1 && like === undefined && isUntouched(editor.page());
      const at = editor.place() + 1;
      // What is shown stays the page that a way back leads to
      const first = { ...next, id: editor.page().id };
      editor.editAll((diagram) => ({
        ...diagram,
        pages: isFirst ? [first] : pages.toSpliced(at, 0, next),
      }));
      if (isFirst) fit();
      else openPage(next.id);
    },
    /** Puts the slides of a talk behind the page that is shown, and shows the first. They take the place of an empty drawing. */
    addSlides(slides: readonly Page[], styles: Diagram['styles']): void {
      const [head] = slides;
      if (head === undefined) return;
      const { pages } = editor.diagram();
      const now = editor.page();
      const isFirst = pages.length === 1 && isUntouched(now);
      const first = isFirst ? { ...head, id: now.id } : head;
      const all = [first, ...slides.slice(1)];
      const at = editor.place() + 1;
      editor.editAll((diagram) => ({
        ...diagram,
        styles,
        pages: isFirst ? all : pages.toSpliced(at, 0, ...all),
      }));
      if (isFirst) fit();
      else openPage(first.id);
    },
    /** The pages that a slide can show: diagrams, and not other slides. */
    pagesToShow: (): readonly Page[] =>
      editor.page().slide === undefined
        ? []
        : editor.diagram().pages.filter((page) => !isSlide(page)),
    /** Shows a page of the drawing on the slide, as large as there is room. It is drawn anew when that page is changed. */
    showOnSlide(id: PageId): void {
      const page = editor.page();
      if (page.slide === undefined) return;
      const shape = newShape('image', editor.layer(), boxOn(page.slide, [0.25, 0.25, 0.5, 0.5]));
      const next = inserted(page, [{ ...shape, shows: id }]);
      editor.edit(() => filled(next, [shape.id], editor.measure) ?? next, { select: [shape.id] });
    },
    layOutSlide(layout: SlideLayout): void {
      const { styles } = editor.diagram();
      editor.edit((page) =>
        page.slide === undefined ? page : dressed(inLayout(page, page.slide, layout), styles),
      );
    },
    /** What the speaker reads. Typing on is one step back. */
    note(text: string): void {
      const notes = text === '' ? undefined : text;
      editor.edit((page) => (page.notes === notes ? page : { ...page, notes }), {
        group: `notes ${editor.page().id}`,
      });
    },
    sizeSlides(size: Slide): void {
      editor.editAll((diagram) => resizedSlides(diagram, size));
      fit();
    },
    /** Puts a page before another one, or at the end. */
    putPage(id: string, before: string | undefined): void {
      const { pages } = editor.diagram();
      const page = pages.find((one) => one.id === id);
      if (page === undefined || id === before) return;
      const others = pages.filter((one) => one !== page);
      const at = others.findIndex((one) => one.id === before);
      const next = others.toSpliced(at === -1 ? others.length : at, 0, page);
      if (next.every((one, i) => one === pages[i])) return;
      editor.editAll((diagram) => ({ ...diagram, pages: next }));
    },
  };
}
