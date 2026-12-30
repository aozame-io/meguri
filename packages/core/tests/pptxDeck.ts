/** Slides for the tests of PowerPoint files, and how such a file is measured. */
import type { ThingId } from '../src/brands';
import type { Point } from '../src/canvas/geometry';
import type { Painter } from '../src/draw/png';
import { newSlide } from '../src/editor/slides';
import { newLine, newShape } from '../src/file/fresh';
import type { XmlElement } from '../src/file/xml';
import {
  endOn,
  newDiagram,
  type Diagram,
  type Line,
  type Page,
  type Shape,
  type Thing,
} from '../src/model';
import { SLIDE_SIZES } from '../src/slide';
import { NO_STYLES } from '../src/style';
import { THEMES, withTheme } from '../src/theme';
import { thingId } from './ids';
import { every, only } from './pptxFile';

const names = {
  paper: 'Paper',
  ink: 'Text',
  title: 'Title',
  accent1: 'A1',
  accent2: 'A2',
  accent3: 'A3',
  accent4: 'A4',
};
export const forest = withTheme(NO_STYLES, THEMES.forest, names);
export const px = (value: string | undefined): number => Number(value) / 9525;

/** A slide with those things on it. */
export function deck(
  things: (layer: string) => readonly Thing[],
  more: Partial<Page> = {},
): Diagram {
  const page = newSlide('One', SLIDE_SIZES.wide, 'blank');
  const layer = page.things[0]?.id ?? '';
  return {
    ...newDiagram(),
    pages: [{ ...page, things: [...page.things, ...things(layer)], ...more }],
  };
}
export const box = (id: ThingId, layer: string, more: Partial<Shape> = {}): Shape => ({
  ...newShape('rectangle', thingId(layer), { x: 100, y: 50, width: 200, height: 100 }),
  id,
  name: id,
  ...more,
});
export const line = (id: ThingId, layer: string, more: Partial<Line> = {}): Line => ({
  ...newLine(thingId(layer), endOn({ x: 0, y: 0 }), endOn({ x: 100, y: 50 }), 'straight'),
  id,
  name: id,
  ...more,
});
/** Draws every picture as the same few bytes, and counts them. */
export function painter() {
  const drawn: string[] = [];
  const paint: Painter = async (svg) => {
    drawn.push(svg);
    return new Uint8Array([0x89, 0x50, 0x4e, 0x47, drawn.length]);
  };
  return { drawn, paint };
}
export const PIXEL = (width: number, height: number): string => {
  const bytes = new Uint8Array(33);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return `data:image/png;base64,${bytes.toBase64()}`;
};
/** The way of a connector as PowerPoint draws it: laid in its box, then mirrored, then turned around the middle. */
export function wayOf(connector: XmlElement): Point[] {
  const { attrs } = only(connector, 'a:xfrm');
  const [off, ext] = [only(connector, 'a:off').attrs, only(connector, 'a:ext').attrs];
  const [x, y, width, height] = [px(off['x']), px(off['y']), px(ext['cx']), px(ext['cy'])];
  const bend = Number(every(connector, 'a:gd')[0]?.attrs['fmla']?.split(' ')[1] ?? 0) / 100_000;
  const corners: Readonly<Record<string, readonly [number, number][]>> = {
    bentConnector2: [[1, 0]],
    bentConnector3: [
      [bend, 0],
      [bend, 1],
    ],
  };
  const inner = corners[only(connector, 'a:prstGeom').attrs['prst'] ?? ''] ?? [];
  const angle = (Number(attrs['rot'] ?? 0) / 60_000) * (Math.PI / 180);
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return [[0, 0] as const, ...inner, [1, 1] as const].map(([across, down]) => {
    const dx = (across - 0.5) * width * (attrs['flipH'] === '1' ? -1 : 1);
    const dy = (down - 0.5) * height * (attrs['flipV'] === '1' ? -1 : 1);
    return { x: x + width / 2 + dx * cos - dy * sin, y: y + height / 2 + dx * sin + dy * cos };
  });
}
