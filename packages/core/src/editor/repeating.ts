/** Lets shapes be drawn again and again, and makes shapes of their own of what is drawn so. */
import type { ThingId } from '../brands';
import { boxAround, middle, minus, type Point } from '../canvas/geometry';
import { repeatedAt } from '../draw/repeating';
import type { Page, Shape, Thing } from '../model';
import { againOf, soundRepeat, type Repeat } from '../repeat';
import { lineBy, lineThrough, shapeBy } from '../shapes/larger';
import { cornersOn } from '../shapes/place';
import { CELL } from '../shapes/tables';
import { soundTilt, type Tilt } from '../tilt';
import type { Editor } from './editor';
import { copied, inserted, movedApart, patched, renamed } from './edits';

/** What stands on a line or in a table has its place from there. */
export const canRepeat = (shape: Shape): boolean =>
  shape.shape !== CELL && shape.placed === undefined;
/** The page with these drawn so many times; once for nothing. */
export const withRepeat = (page: Page, ids: readonly string[], repeat: Repeat | undefined): Page =>
  patched(page, ids, (thing) =>
    thing.kind === 'shape' && canRepeat(thing) ? { ...thing, repeats: soundRepeat(repeat) } : thing,
  );

/** The page with these turned in space; flat for nothing. */
export const withTilt = (page: Page, ids: readonly string[], tilt: Tilt): Page =>
  patched(page, ids, (thing) =>
    thing.kind === 'shape' && canRepeat(thing) ? { ...thing, tilt: soundTilt(tilt) } : thing,
  );

/** A thing with all that lies in it, larger around its middle. */
const grown = (things: readonly Thing[], top: ThingId, by: number): readonly Thing[] =>
  by === 1
    ? things
    : things.map((thing) => {
        if (thing.kind === 'layer') return thing;
        const within = ({ x, y }: Point): Point => ({ x: x * by, y: y * by });
        if (thing.kind === 'line') return lineThrough(lineBy(thing, by), within);
        const { x, y, width, height } = thing.box;
        const size = { width: width * by, height: height * by };
        const corner =
          thing.id === top
            ? { x: x + (width - size.width) / 2, y: y + (height - size.height) / 2 }
            : within({ x, y });
        return { ...shapeBy(thing, by), box: { ...corner, ...size } };
      });

export function repeatCommands(editor: Editor) {
  const repeating = (): Shape[] =>
    editor.state().fixed
      ? []
      : editor
          .chosen()
          .filter((thing): thing is Shape => thing.kind === 'shape' && thing.repeats !== undefined);
  return {
    hasRepeat: (): boolean => repeating().length > 0,
    /** All that is drawn again is a shape of its own from then on. */
    endRepeat(): void {
      const shapes = repeating();
      if (shapes.length === 0) return;
      const { placed } = editor.scene();
      const page = withRepeat(
        editor.page(),
        shapes.map(({ id }) => id),
        undefined,
      );
      const ways = new Map<ThingId, Point>();
      const made = shapes.flatMap((shape) => {
        const at = placed.get(shape.id);
        const box = at && boxAround(cornersOn(at));
        if (shape.repeats === undefined || box === undefined) return [];
        const things = copied(page, [shape.id]);
        return againOf(shape.repeats, box).flatMap((again) => {
          const all = renamed(
            grown(things, shape.id, again.size),
            shape.parent ?? editor.layer(),
            () => true,
          );
          const top = all[things.findIndex(({ id }) => id === shape.id)];
          if (top?.kind !== 'shape') return [];
          ways.set(top.id, minus(repeatedAt(again, middle(box)), middle(box)));
          const turned = { ...top, rotation: (top.rotation + again.turn) % 360 };
          return all.map((thing) => (thing === top ? turned : thing));
        });
      });
      editor.edit(() => movedApart(inserted(page, made), ways), {
        select: [...shapes.map(({ id }) => id), ...ways.keys()],
      });
    },
  };
}
