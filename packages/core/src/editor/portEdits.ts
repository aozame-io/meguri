/** Places of one's own on a shape, for lines to be fixed to. */
import { NO_THING } from '../brands';
import { distance, middle, turned, type Point } from '../canvas/geometry';
import type { Shape } from '../model';
import type { Placed } from '../shapes/place';
import type { Editor } from './editor';
import { patched } from './edits';
import { portsOf } from './ports';

/** How near the pointer has to be to a place, or to an edge, to mean it. In pixels of the screen. */
const NEAR = 10;
/** Where on the shape a point of the sheet is, as parts of its width and height. */
function partAt({ box, rotation }: Placed, point: Point, near: number): Point {
  const { x, y } = turned(point, middle(box), -rotation);
  const part = (at: number, size: number): number => {
    // An edge and the middle are meant by what is near them
    const found = [0, size / 2, size].find((spot) => Math.abs(at - spot) <= near) ?? at;
    return Math.min(1, Math.max(0, Math.round((found / size) * 100) / 100));
  };
  return { x: part(x - box.x, box.width), y: part(y - box.y, box.height) };
}

export function portCommands(editor: Editor) {
  const only = (): Placed | undefined => {
    const [id = NO_THING, second] = editor.selection();
    const placed = second === undefined ? editor.scene().placed.get(id) : undefined;
    return placed !== undefined && placed.box.width > 0 && placed.box.height > 0
      ? placed
      : undefined;
  };
  const near = (): number => NEAR / editor.state().view.scale;
  const portsNow = (placed: Placed) => portsOf(placed, editor.state().view.scale);
  const portAt = (placed: Placed, at: Point): Point | undefined =>
    portsNow(placed).find(({ point }) => distance(point, at) <= near())?.part;
  const set = ({ shape }: Placed, ports: Shape['ports']): void =>
    editor.edit((page) =>
      patched(page, [shape.id], (thing) => (thing.kind === 'shape' ? { ...thing, ports } : thing)),
    );
  return {
    /** Whether the chosen shape has a place for lines at that point of the sheet; nothing when no shape is chosen alone. */
    hasPort(at: Point): boolean | undefined {
      const placed = only();
      return placed && portAt(placed, at) !== undefined;
    },
    /** Makes a place for lines there. The shape then has the places it had, and that one. */
    addPort(at: Point): void {
      const placed = only();
      if (placed === undefined || portAt(placed, at) !== undefined) return;
      const parts = portsNow(placed).map(({ part }) => part);
      set(placed, [...parts, partAt(placed, at, near())]);
    },
    /** Takes the place for lines there away. Lines that are fixed to it stay. */
    removePort(at: Point): void {
      const placed = only();
      const gone = placed && portAt(placed, at);
      if (placed === undefined || gone === undefined) return;
      set(
        placed,
        portsNow(placed).flatMap(({ part }) => (part === gone ? [] : [part])),
      );
    },
    hasOwnPorts: (): boolean => only()?.shape.ports !== undefined,
    /** Gives the shape the places back that every shape has. */
    resetPorts(): void {
      const placed = only();
      if (placed !== undefined) set(placed, undefined);
    },
  };
}
