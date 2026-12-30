/** What CSS has no words for, as files of SVG beside the page, and the pictures and videos of the drawing. */
import { ThingId, sure } from '../brands';
import { grow, minus, type Box } from '../canvas/geometry';
import { mark, svgText, tidy } from '../canvas/marks';
import { sceneOf, type Scene } from '../draw/scene';
import { sceneOfOnly } from '../draw/sceneOnly';
import type { Measure } from '../draw/text';
import { boundsWithTexts } from '../draw/textBounds';
import type { Rule } from '../editor/placeRules';
import { newLayer, type Page, type Shape } from '../model';
import { naming, slugOf } from './names';

/** A file of a page: its text, or an address of the kind `data:` that holds it. */
export type SitePicture = {
  readonly name: string;
  readonly content: { readonly svg: string } | { readonly data: string };
};
/** A drawing, and where it is: from the corner of the shape that it is of, or on the sheet. */
export type Drawn = { readonly file: string; readonly box: Box };

const DATA = /^data:(?:image|video)\/(?<kind>[\w.+-]+)[;,]/u;
const ENDS: Readonly<Record<string, string>> = { jpeg: 'jpg', 'svg+xml': 'svg' };
/** Signs at the ends of lines reach that far, in the widths of the line. */
const ENDING = 3;

export function pictures(page: Page, measure: Measure) {
  const nameFor = naming();
  const files = new Map<string, SitePicture>();
  /** The same picture is one file, however often it is seen. */
  const keep = (key: string, wanted: string, end: string, content: SitePicture['content']) => {
    const known = files.get(key);
    if (known !== undefined) return known.name;
    // Not every program that opens an archive reads names in all letters
    const name = slugOf(wanted).replaceAll(/[^a-z\d-]+/gu, '');
    const made = `images/${nameFor(name === '' ? 'picture' : name, 'picture')}.${end}`;
    files.set(key, { name: made, content });
    return made;
  };
  const drawn = (scene: Scene, name: string, most: number): Drawn | undefined => {
    const bounds = boundsWithTexts(scene, measure);
    const { marks } = scene;
    if (bounds === undefined || marks.length === 0) return undefined;
    const around = grow(bounds, Math.ceil(most) + 1);
    const [x, y] = [Math.floor(around.x), Math.floor(around.y)];
    const box = {
      x,
      y,
      width: Math.ceil(around.x + around.width) - x,
      height: Math.ceil(around.y + around.height) - y,
    };
    const { width, height } = box;
    // From its own corner, so that the same form at two places is one file
    const viewBox = `0 0 ${String(width)} ${String(height)}`;
    const svg = svgText(
      mark('svg', { xmlns: 'http://www.w3.org/2000/svg', width, height, viewBox }, [
        mark('g', { transform: `translate(${String(tidy(-x))} ${String(tidy(-y))})` }, marks),
      ]),
    );
    return { file: keep(svg, name, 'svg', { svg }), box };
  };
  return {
    files: (): readonly SitePicture[] => [...files.values()],
    /** An image or a video of the drawing; nothing for one that is not in it. */
    file(address: string, name: string): string | undefined {
      const kind = DATA.exec(address)?.groups?.['kind'];
      return kind === undefined
        ? undefined
        : keep(address, name, ENDS[kind] ?? slugOf(kind), { data: address });
    },
    /** The form of a shape, without its text and without what lies in it. How it stands is up to CSS. */
    form(shape: Shape, name: string): Drawn | undefined {
      const { width, height } = shape.box;
      const layer = newLayer(sure(ThingId, 'layer'));
      const alone: Shape = {
        ...shape,
        parent: layer.id,
        box: { x: 0, y: 0, width, height },
        rotation: 0,
        text: [],
        look: { ...shape.look, opacity: 1, mix: undefined },
        collapsed: false,
        foldable: false,
        link: undefined,
        tooltip: undefined,
      };
      const scene = sceneOf(
        { ...page, things: [layer, alone], rules: undefined },
        { measure, live: false },
      );
      return drawn(scene, name, shape.look.strokeWidth);
    },
    /** Things as they are on the sheet, with all that lies in them. */
    whole(scene: Scene, id: ThingId, name: string): Drawn | undefined {
      const line = scene.lines.get(id)?.line;
      const { strokeWidth } = line?.look ?? scene.placed.get(id)?.shape.look ?? { strokeWidth: 1 };
      const ends = line === undefined ? 0 : Math.max(line.start.size, line.end.size) + ENDING;
      return drawn(sceneOfOnly(scene, [id]), name, strokeWidth * (line ? ENDING : 1) + ends);
    },
  };
}
export type Pictures = ReturnType<typeof pictures>;

/** Where a drawing stands in something with that corner. */
export const boxIn = (box: Box, corner: { readonly x: number; readonly y: number }): Box => ({
  ...box,
  ...minus(box, corner),
});
export const px = (value: number): string => `${String(tidy(value))}px`;
/** Where it lies, for CSS. */
export const drawnRules = ({ box }: Drawn): Rule[] => [
  ['position', 'absolute'],
  ['left', px(box.x)],
  ['top', px(box.y)],
  ['width', px(box.width)],
  ['height', px(box.height)],
];
