/** Several shapes made one: together, cut out of each other, or only where they overlap. */
import { add, middle, turned } from '../canvas/geometry';
import { shapePath } from '../draw/thingMarks';
import { combined, type Combine } from '../shapes/combine';
import { formOf, isBare } from '../shapes/forms';
import { pathOfWay } from '../shapes/knots';
import { isLane, paramsOf } from '../shapes/lanes';
import { mapped, strokesOf, type Path } from '../shapes/path';
import { drawnSize, isLocked, settled, type Placed } from '../shapes/place';
import { carveCommands } from './carving';
import type { Editor } from './editor';
import { removed, retied } from './edits';
import { reshaped, wayOnSheet } from './ways';

/** The outline on the sheet. Nothing for what has none that is filled, such as a picture or a text. */
function outlineOf(placed: Placed): Path | undefined {
  const { shape, box, rotation } = placed;
  const way = wayOnSheet(placed);
  if (way !== undefined) return way.closed ? pathOfWay(way) : undefined;
  const { edge } = formOf(shape.shape);
  if (edge === undefined && isBare(shape.shape)) return undefined;
  const path =
    edge === undefined
      ? shapePath(placed)
      : settled(shape, box, edge(...drawnSize(shape, box), paramsOf(shape)));
  if (strokesOf(path).some((stroke) => stroke.at(-1)?.by !== 'close')) return undefined;
  return mapped(path, (point) => turned(add(point, box), middle(box), rotation));
}

export function combineCommands(editor: Editor) {
  /** The chosen shapes from the back to the front, when all of them can be made one. */
  const forms = (): { placed: Placed; path: Path }[] => {
    const { family, order, placed } = editor.scene();
    const chosen = new Set(editor.selection());
    if (editor.state().fixed || chosen.size < 2) return [];
    const plain = order.flatMap((thing) => {
      const at = chosen.has(thing.id) ? placed.get(thing.id) : undefined;
      if (at === undefined || thing.kind !== 'shape') return [];
      const isOwn = isLane(thing) || thing.container || thing.placed !== undefined;
      const holds = (family.within.get(thing.id)?.length ?? 0) > 0;
      const isPlain = !isOwn && !holds && at.edges === undefined && !NO_FORM.has(thing.shape);
      return isPlain && !isLocked(family, thing) ? [at] : [];
    });
    // The outlines take the most time, and with a line among many shapes there is no need for them
    if (plain.length !== chosen.size) return [];
    const found = plain.flatMap((at) => {
      const path = outlineOf(at);
      return path === undefined ? [] : [{ placed: at, path }];
    });
    return found.length === chosen.size ? found : [];
  };
  return {
    ...carveCommands(editor),
    canCombine: (): boolean => forms().length > 0,
    /**
     * The shape furthest back becomes that of all, and keeps its look, its text and its lines. The lines of the others
     * go to it. Says whether something was left.
     */
    combine(how: Combine): boolean {
      const all = forms();
      const [first, ...others] = all;
      if (first === undefined) return false;
      const way = combined(
        all.map(({ path }) => path),
        how,
      );
      if (way === undefined) return false;
      const { id } = first.placed.shape;
      const gone = others.map(({ placed }) => placed.shape.id);
      editor.edit((page) => removed(retied(reshaped(page, first.placed, way), gone, id), gone), {
        select: [id],
      });
      return true;
    },
  };
}
const NO_FORM: ReadonlySet<string> = new Set(['text', 'line', 'image', 'icon', 'group']);
