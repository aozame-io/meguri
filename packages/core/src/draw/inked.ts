/** The letters of a shape as a form: drawn large by the browser, whose fonts give away no outlines, and traced. */
import { Color, NO_THING, sure } from '../brands';
import { grow, type Box } from '../canvas/geometry';
import { newPage, type Diagram, type Page, type Shape } from '../model';
import { wayAt, type Way } from '../shapes/knots';
import type { Placed } from '../shapes/place';
import { tracedWay, type Cover } from '../shapes/tracing';
import { drawnOn } from './raster';
import { sceneOf } from './scene';
import { drawSvg } from './svg';
import type { Measure } from './text';
import { boundsWithTexts } from './textBounds';

const INK = sure(Color, '#000000');
/** The dots for the size of the text, and the most that there are in all. */
const FINE = 160;
const MOST_DOTS = 12e6;
const MOST_SIDE = 8000;

/** What the browser draws of an SVG file, with so many dots for one of the sheet. */
export type Inking = (svg: string, scale: number) => Promise<Cover>;
const inkedHere: Inking = async (svg, scale) => {
  const context = await drawnOn(svg, scale);
  const { width, height } = context.canvas;
  const { data } = context.getImageData(0, 0, width, height);
  // Only how much is covered counts: every fourth number of a dot
  return {
    dots: new Uint8Array(width * height).map((_, i) => data[i * 4 + 3] ?? 0),
    width,
    height,
  };
};

/** The shape with nothing but black letters, where it lies on the sheet, without its turn. */
function lettersOnly({ shape, box }: Placed): Shape {
  const { look, textLook } = shape;
  return {
    ...shape,
    parent: NO_THING,
    box,
    rotation: 0,
    placed: undefined,
    text: shape.text.map((run) => ({ ...run, color: undefined, back: undefined })),
    textLook: {
      ...textLook,
      color: INK,
      underlineColor: undefined,
      back: undefined,
      edge: undefined,
    },
    look: {
      ...look,
      fill: undefined,
      gradient: undefined,
      paints: undefined,
      body: undefined,
      stroke: undefined,
      opacity: 1,
      fade: undefined,
      shadow: false,
      effects: undefined,
      mix: undefined,
    },
    image: undefined,
    film: undefined,
    chart: undefined,
    component: undefined,
    repeats: undefined,
    tilt: undefined,
    number: undefined,
    motion: undefined,
    hidden: false,
  };
}
/** All that is drawn of them, also beside the shape. */
function roomOf(page: Page, { shape, box }: Placed, measure: Measure): Box {
  const seen = boundsWithTexts(sceneOf(page, { measure, live: false }), measure) ?? box;
  const { size, sideways, direction } = shape.textLook;
  // Letters that go down may reach beyond the box unseen by what looks for the bounds
  const isAcross = sideways || direction !== undefined;
  return grow(seen, size + (isAcross ? Math.max(box.width, box.height) : 0));
}

/** The letters where they are on the sheet, before the shape is turned. `undefined` when there are none to be seen. */
export async function lettersAsWay(
  diagram: Diagram,
  placed: Placed,
  { measure, inking = inkedHere }: { measure: Measure; inking?: Inking | undefined },
): Promise<Way | undefined> {
  const only = { ...placed, shape: lettersOnly(placed) };
  const blankPage = newPage('');
  const page = { ...blankPage, things: [...blankPage.things, only.shape] };
  const area = roomOf(page, only, measure);
  const largest = Math.min(
    MOST_SIDE / Math.max(area.width, area.height),
    Math.sqrt(MOST_DOTS / (area.width * area.height)),
  );
  const scale = Math.min(largest, Math.max(1, FINE / only.shape.textLook.size));
  const svg = drawSvg({ ...diagram, pages: [page] }, { area, measure });
  const cover = await inking(svg, scale);
  const [across, down] = [area.width / cover.width, area.height / cover.height];
  const way = tracedWay(cover);
  return way && wayAt(way, ({ x, y }) => ({ x: area.x + x * across, y: area.y + y * down }));
}
