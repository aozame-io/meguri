/** A page as an SVG file, which every program that shows pictures can open. */
import type { ThingId } from '../brands';
import { boxAround, cornersOf, grow, type Box } from '../canvas/geometry';
import { mark, svgText, tidy, type Mark } from '../canvas/marks';
import { writeDrawio } from '../file/write';
import { fontFace, fontsIn } from '../fontFile';
import type { Diagram, Page } from '../model';
import { movingOn, pageAt } from '../shapes/motions';
import { sheetsUnder } from '../sheet';
import { SLIDE_PAPER, slideBox } from '../slide';
import { behind } from './backdrop';
import { ringStyle, RING_ROOM, withButtons, type Buttons } from './buttons';
import { darkOf, isOwnPaper, type Colors } from './dark';
import { FLOW_STYLE } from './flow';
import type { Formulas } from './formulas';
import { movingMarks, reachOf } from './movingMarks';
import { withNames } from './naming';
import { forReader } from './reader';
import { apart } from './renaming';
import { sceneOf, type Scene } from './scene';
import { sceneOfOnly } from './sceneOnly';
import { withStandIns, type ScreenPictures } from './standIns';
import { lettersHere, measureOn, withFormulas, type Measure } from './text';
import { boundsWithTexts } from './textBounds';
import { fontRules } from './webFonts';

export type SvgOptions = {
  /** Which page, from 0. Left out, the first. */
  readonly page?: number | undefined;
  /** The ids of what is drawn, with all that lies in it. Left out, everything on the page. */
  readonly only?: readonly ThingId[] | undefined;
  /** As large as the sheets of paper that the drawing lies on, when its page has such: `paper` of the page. Left out, as large as the drawing. */
  readonly sheets?: boolean | undefined;
  /** The part of the sheet that is seen. Left out, all that is drawn, with the `margin` around it. */
  readonly area?: Box | undefined;
  /** How long the motions of its shapes have gone on, in milliseconds. Left out, everything is where it is drawn. */
  readonly time?: number | undefined;
  /** Lets the shapes move that have a motion, by themselves wherever the file is shown. Left out, they are where they are drawn, or where `time` says. */
  readonly moves?: boolean | undefined;
  /** The space around the drawing. Left out, 10, and none around a slide. */
  readonly margin?: number | undefined;
  /** A color behind it. Left out, that of the page, and else nothing. */
  readonly background?: string | undefined;
  /** Draws the grid of the page behind everything, as the editor shows it. */
  readonly grid?: boolean | undefined;
  /** `dark` for a picture on a dark page: the paper becomes dark, and each color gets one that stands out from it as much. `auto` for an SVG inside of a page, whose `color-scheme` then decides. `reader` for a file: light, and dark for whoever has a dark screen. Left out, `light`. */
  readonly theme?: 'light' | 'dark' | 'auto' | 'reader' | undefined;
  /** The names of shapes that are buttons in an SVG inside of a page, by their ids. Each can be reached with the Tab key, and has its id as `data-thing`. What a press does is up to the page. */
  readonly buttons?: Buttons | undefined;
  /** Gives each thing its id as `data-thing`, for a page that the picture is a part of. A link to another page of the drawing goes to `#page-2` then. */
  readonly named?: boolean | undefined;
  /** What the names within the picture end with, so that several can be parts of one page. */
  readonly ending?: string | undefined;
  /** Puts the drawing itself into the file as well (`.drawio.svg`), so that it can be opened again and edited: all of it, also with `only`. */
  readonly embed?: boolean | undefined;
  /** Puts the fonts of the drawing into the file. Left out, they are: a picture knows no others than its own and those of the computer. */
  readonly fonts?: boolean | undefined;
  /** How wide a text is. Left out, the browser is asked; where there is none, it is guessed. */
  readonly measure?: Measure | undefined;
  /** What draws the formulas in the texts: `await mathjax()` from `meguri/math`. Left out, they stay as they are written. */
  readonly formulas?: Formulas | undefined;
  /** Pictures of the real screens in it, by the ids of their shapes: `await stage.screenPictures()`. Left out, a screen is the shape that it lies on, with what is set for it. */
  readonly screens?: ScreenPictures | undefined;
};

/** The color of the page. White has none, save on a slide: a picture is put on something white or dark itself. */
function paperOf(
  { slide, background = slide && SLIDE_PAPER }: Page,
  colors: Colors,
): string | undefined {
  if (background === undefined || colors === 'light') return background;
  const dark = darkOf(background);
  return colors === 'dark' ? dark : `light-dark(${background}, ${dark})`;
}
const LINES = { light: '#d9d9d9', dark: '#3d3d3d', both: 'light-dark(#d9d9d9, #3d3d3d)' } as const;
/** The lines of the grid, which are where the editor has them, whatever the picture begins with. */
function gridMarks(size: number, box: Box, colors: Colors): Mark[] {
  const id = `meguri-grid-${String(tidy(size)).replace('.', '_')}`;
  const all = { patternUnits: 'userSpaceOnUse', x: 0, y: 0, width: size, height: size };
  const line = { d: `M${String(size)} 0H0V${String(size)}`, fill: 'none', stroke: LINES[colors] };
  return [
    mark('pattern', { id, ...all }, [mark('path', line)]),
    mark('rect', { ...box, fill: `url(#${id})` }),
  ];
}
const COLORS = { light: 'light', dark: 'dark', auto: 'both', reader: 'both' } as const;

/** The picture as marks, with the names in it that it is asked for. The files of the fonts are not in it. */
export function drawnSvg(diagram: Diagram, options: SvgOptions): Mark {
  const asked = diagram.pages[options.page ?? 0];
  if (asked === undefined) throw new RangeError('the drawing has no such page');
  const then = options.time === undefined ? asked : pageAt(asked, options.time);
  const page = withStandIns(then, options.screens);
  const moves = options.moves === true && options.time === undefined && movingOn(page).length > 0;
  const letters = options.measure ?? lettersHere();
  const measure = measureOn(page, withFormulas(letters, options.formulas ?? letters.formulas));
  const colors = isOwnPaper(page) ? 'light' : COLORS[options.theme ?? 'light'];
  const drawing = { measure, live: false, colors };
  const sceneAt = (at: Page): Scene => {
    const whole = sceneOf(at, drawing);
    return options.only === undefined ? whole : sceneOfOnly(whole, options.only);
  };
  const scene = sceneAt(page);
  const { marks, style } = moves
    ? movingMarks(page, scene, drawing)
    : { marks: scene.marks, style: '' };
  const slide = options.only === undefined ? slideBox(page) : undefined;
  const back = options.only === undefined ? behind(diagram, page, { measure, colors }) : undefined;
  const seen = moves
    ? reachOf(page, (at) => boundsWithTexts(sceneAt(at), measure))
    : boundsWithTexts(scene, measure);
  const boxes = [seen, back?.bounds].flatMap((box) => box ?? []);
  const drawn = boxAround(boxes.flatMap(cornersOf)) ?? { x: 0, y: 0, width: 1, height: 1 };
  const onSheets = options.sheets === true && page.paper !== undefined;
  const bounds = slide ?? (onSheets ? sheetsUnder(page.paper, drawn) : drawn);
  const hasButtons = Object.keys(options.buttons ?? {}).length > 0;
  const room = slide === undefined && !onSheets ? 10 : 0;
  const { x, y, width, height } =
    options.area ?? grow(bounds, Math.max(options.margin ?? room, hasButtons ? RING_ROOM : 0));
  const flows = [...scene.lines.values()].some(({ line }) => line.flow !== undefined);
  const fonts = options.fonts === false ? undefined : fontRules(page);
  const background = options.background ?? paperOf(page, colors);
  const pressed = withButtons({ ...scene, marks }, options.buttons ?? {});
  const things = options.named === true ? withNames(pressed, scene, diagram) : pressed;
  const isPart = options.named === true || options.ending !== undefined || options.theme === 'auto';
  const isMixed = [...scene.placed.values()].some(({ shape }) => shape.look.mix !== undefined);
  const picture = mark(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      width,
      height,
      viewBox: [x, y, width, height].map((value) => String(tidy(value))).join(' '),
      // As a picture it would hide the buttons in it from some screen readers
      role: hasButtons ? 'none' : undefined,
      content: options.embed === true ? writeDrawio(diagram) : undefined,
    },
    [
      ...(background === undefined
        ? []
        : [mark('rect', { x, y, width, height, fill: background })]),
      ...(back?.marks ?? []),
      ...(options.grid === true ? gridMarks(page.gridSize, { x, y, width, height }, colors) : []),
      ...(fonts === undefined ? [] : [mark('style', {}, [fonts])]),
      ...(flows ? [mark('style', {}, [FLOW_STYLE])] : []),
      ...(style === '' ? [] : [mark('style', {}, [style])]),
      // Colors mix with those of other things, and not with the paper, nor with the page that the picture is a part of
      ...(isMixed && (background !== undefined || isPart)
        ? [mark('g', { style: 'isolation:isolate' }, things)]
        : things),
      ...(hasButtons ? [mark('style', {}, [ringStyle(colors)])] : []),
    ],
  );
  const { ending } = options;
  const own = options.theme === 'reader' ? forReader(picture) : picture;
  return ending === undefined ? own : apart(own, ending);
}

/** The drawing as the text of an SVG file, as large as what is on the page, or as the slide. */
export function drawSvg(diagram: Diagram, options: SvgOptions = {}): string {
  const text = svgText(drawnSvg(diagram, options));
  const faces =
    options.fonts === false ? [] : fontsIn(text, diagram.fonts).map((font) => fontFace(font));
  // Behind the first tag: there is no `>` in what the tag says
  return faces.length === 0 ? text : text.replace('>', () => `><style>${faces.join('')}</style>`);
}
