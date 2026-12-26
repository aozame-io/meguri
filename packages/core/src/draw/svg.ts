/** A page as an SVG file, which every program that shows pictures can open. */
import { grow } from '../canvas/geometry';
import { mark, svgText, tidy } from '../canvas/marks';
import { writeDrawio } from '../file/write';
import type { Diagram, Page } from '../model';
import { SLIDE_PAPER, slideBox } from '../slide';
import { ringStyle, RING_ROOM, withButtons, type Buttons } from './buttons';
import { darkOf, isOwnPaper, type Colors } from './dark';
import { FLOW_STYLE } from './flow';
import type { Formulas } from './formulas';
import { sceneOf } from './scene';
import { sceneOfOnly } from './sceneOnly';
import { lettersHere, measureOn, withFormulas, type Measure } from './text';
import { boundsWithTexts } from './textBounds';

export type SvgOptions = {
  /** Which page, from 0. Left out, the first. */
  readonly page?: number | undefined;
  /** The ids of what is drawn, with all that lies in it. Left out, everything on the page. */
  readonly only?: readonly string[] | undefined;
  /** The space around the drawing. Left out, 10, and none around a slide. */
  readonly margin?: number | undefined;
  /** A color behind it. Left out, that of the page, and else nothing. */
  readonly background?: string | undefined;
  /** `dark` for a picture on a dark page: the paper becomes dark, and each color gets one that stands out from it as much. `auto` for an SVG inside of a page, whose `color-scheme` then decides. Left out, `light`. */
  readonly theme?: 'light' | 'dark' | 'auto' | undefined;
  /** The names of shapes that are buttons in an SVG inside of a page, by their ids. Each can be reached with the Tab key, and has its id as `data-thing`. What a press does is up to the page. */
  readonly buttons?: Buttons | undefined;
  /** Puts the drawing itself into the file as well (`.drawio.svg`), so that it can be opened again and edited: all of it, also with `only`. */
  readonly embed?: boolean | undefined;
  /** How wide a text is. Left out, the browser is asked; where there is none, it is guessed. */
  readonly measure?: Measure | undefined;
  /** What draws the formulas in the texts: `await mathjax()` from `meguri/math`. Left out, they stay as they are written. */
  readonly formulas?: Formulas | undefined;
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
const COLORS = { light: 'light', dark: 'dark', auto: 'both' } as const;

/** The drawing as the text of an SVG file, as large as what is on the page, or as the slide. */
export function drawSvg(diagram: Diagram, options: SvgOptions = {}): string {
  const page = diagram.pages[options.page ?? 0];
  if (page === undefined) throw new RangeError('the drawing has no such page');
  const letters = options.measure ?? lettersHere();
  const measure = measureOn(page, withFormulas(letters, options.formulas ?? letters.formulas));
  const colors = isOwnPaper(page) ? 'light' : COLORS[options.theme ?? 'light'];
  const whole = sceneOf(page, { measure, live: false, colors });
  const scene = options.only === undefined ? whole : sceneOfOnly(whole, options.only);
  const slide = options.only === undefined ? slideBox(page) : undefined;
  const bounds = slide ?? boundsWithTexts(scene, measure) ?? { x: 0, y: 0, width: 1, height: 1 };
  const hasButtons = Object.keys(options.buttons ?? {}).length > 0;
  const room = slide === undefined ? 10 : 0;
  const { x, y, width, height } = grow(
    bounds,
    Math.max(options.margin ?? room, hasButtons ? RING_ROOM : 0),
  );
  const flows = [...scene.lines.values()].some(({ line }) => line.flow !== undefined);
  const background = options.background ?? paperOf(page, colors);
  const things = withButtons(scene, options.buttons ?? {});
  const isMixed = [...scene.placed.values()].some(({ shape }) => shape.look.mix !== undefined);
  return svgText(
    mark(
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
        ...(flows ? [mark('style', {}, [FLOW_STYLE])] : []),
        // Colors mix with those of other things, and not with the paper
        ...(isMixed && background !== undefined
          ? [mark('g', { style: 'isolation:isolate' }, things)]
          : things),
        ...(hasButtons ? [mark('style', {}, [ringStyle(colors)])] : []),
      ],
    ),
  );
}
