import type { ThingId } from '../brands';
import { bytesOf } from '../bytes';
/** Pictures made of forms taken apart: each form of an SVG becomes a shape that can be changed. */
import { add, middle, turned, type Box, type Point } from '../canvas/geometry';
import { sceneOf } from '../draw/scene';
import { guessed } from '../draw/text';
import { plain, type Page, type Shape } from '../model';
import type { SvgShapes } from '../svg/read';
import type { Editor } from './editor';
import { scaledWhole } from './scaling';

const SVG = /^data:image\/svg\+xml(?:;[^,]*)?,/iu;

/** The text of the picture; nothing when its address is damaged. */
function svgIn(address: string): string | undefined {
  const head = SVG.exec(address)?.[0];
  if (head === undefined) return undefined;
  const data = address.slice(head.length);
  try {
    return head.toLowerCase().endsWith(';base64,')
      ? new TextDecoder().decode(bytesOf(data))
      : decodeURIComponent(data);
  } catch {
    return undefined;
  }
}

const within = (shape: Shape, parent: ThingId): Shape => ({ ...shape, parent });
const around = (width: number, height: number, at: Point): Box => ({
  x: at.x - width / 2,
  y: at.y - height / 2,
  width,
  height,
});
/** The shapes in place of the picture, where its forms were seen. The outer one has its id, so lines to it stay. */
function unpacked(page: Page, picture: Shape, { shapes, size }: SvgShapes): Page {
  const [first] = shapes;
  if (first === undefined || !(size.width > 0 && size.height > 0)) return page;
  const { id, parent, box, rotation } = picture;
  const by = Math.min(box.width / size.width, box.height / size.height);
  const spot = middle(first.box);
  const center: Point = turned(
    add(middle(box), { x: (spot.x - size.width / 2) * by, y: (spot.y - size.height / 2) * by }),
    middle(box),
    rotation,
  );
  const top: Shape = {
    ...first,
    id,
    parent,
    name: picture.name ?? first.name,
    rotation: (first.rotation + rotation) % 360,
    box: around(first.box.width, first.box.height, center),
  };
  const inside = shapes.slice(1).map((shape) => within(shape, id));
  const next = {
    ...page,
    things: page.things.flatMap((thing) => (thing.id === id ? [top, ...inside] : [thing])),
  };
  const scene = sceneOf(next, { measure: guessed, live: false });
  const from = scene.placed.get(id)?.box;
  if (from === undefined) return next;
  const to = around(from.width * by, from.height * by, middle(from));
  return scaledWhole(next, scene, [id], { from, to });
}

export function unpackCommands(editor: Editor) {
  /** Only one that shows all of the picture and nothing else can go without a loss. */
  const packed = (): Shape | undefined => {
    const [thing, second] = editor.chosen();
    if (thing?.kind !== 'shape' || second !== undefined || editor.state().fixed) return undefined;
    const isPlain =
      thing.crop === undefined &&
      thing.tone === undefined &&
      thing.small === undefined &&
      thing.component === undefined &&
      thing.placed === undefined &&
      plain(thing.text) === '' &&
      (editor.scene().family.within.get(thing.id) ?? []).length === 0;
    return isPlain && SVG.test(thing.image ?? '') ? thing : undefined;
  };
  return {
    canUnpack: (): boolean => packed() !== undefined,
    /** Makes shapes of the chosen picture. `false` when there is nothing in it that could be one. */
    async unpack(): Promise<boolean> {
      const picture = packed();
      const text = svgIn(picture?.image ?? '');
      if (picture === undefined || text === undefined) return false;
      const { readSvg } = await import('../svg/read');
      const found = readSvg(text);
      if (found === undefined) return false;
      editor.edit((page) => {
        const now = page.things.find(({ id }) => id === picture.id);
        // Loading takes a moment, in which it may have been changed
        return now?.kind === 'shape' && now.image === picture.image
          ? unpacked(page, now, found)
          : page;
      });
      return true;
    },
  };
}
