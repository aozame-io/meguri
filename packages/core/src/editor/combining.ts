/** Several shapes made one: together, cut out of each other, or only where they overlap. */
import type { ThingId } from '../brands';
import { add, middle, turned } from '../canvas/geometry';
import { shapePath } from '../draw/thingMarks';
import type { Thing } from '../model';
import { dividedForms, madeOf, waysOfPath } from '../shapes/dividing';
import { formOf, isBare } from '../shapes/forms';
import { boundsOfWay, pathOfWay, type Combine, type Way } from '../shapes/knots';
import { isLane, paramsOf } from '../shapes/lanes';
import { mapped, strokesOf, type Path } from '../shapes/path';
import { drawnSize, isLocked, settled, type Placed } from '../shapes/place';
import { carveCommands, withTwin } from './carving';
import type { Editor } from './editor';
import { removed, retied } from './edits';
import { pieceCommands } from './pieces';
import { reshaped, wayOnSheet } from './ways';

/** The outline on the sheet. Nothing for what has none that is filled, such as a picture or a text. */
export function filledOutline(placed: Placed): Path | undefined {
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

/** A shape that is only its form: no container, nothing in it, and not locked. */
export function plainForm(editor: Editor, thing: Thing): Placed | undefined {
  const { family, placed } = editor.scene();
  const at = placed.get(thing.id);
  if (at === undefined || thing.kind !== 'shape') return undefined;
  const isOwn = isLane(thing) || thing.container || thing.placed !== undefined;
  const holds = (family.within.get(thing.id)?.length ?? 0) > 0;
  const isPlain = !isOwn && !holds && at.edges === undefined && !NO_FORM.has(thing.shape);
  return isPlain && !isLocked(family, thing) ? at : undefined;
}

/** The chosen shapes from the back to the front, when all of them can be made one. */
export function formsChosen(editor: Editor): { placed: Placed; path: Path }[] {
  const { order } = editor.scene();
  const chosen = new Set(editor.selection());
  if (editor.state().fixed || chosen.size < 2) return [];
  const plain = order.flatMap((thing) =>
    chosen.has(thing.id) ? (plainForm(editor, thing) ?? []) : [],
  );
  // The outlines take the most time, and with a line among many shapes there is no need for them
  if (plain.length !== chosen.size) return [];
  const found = plain.flatMap((at) => {
    const path = filledOutline(at);
    return path === undefined ? [] : [{ placed: at, path }];
  });
  return found.length === chosen.size ? found : [];
}
export function combineCommands(editor: Editor) {
  const forms = () => formsChosen(editor);
  return {
    ...carveCommands(editor),
    ...pieceCommands(editor),
    canCombine: (): boolean => forms().length > 0,
    /**
     * The shape furthest back becomes that of all, and keeps its look, its text and its lines. The lines of the others
     * go to it. Says whether something was left.
     */
    combine(how: Combine): boolean {
      const all = forms();
      const [first, ...others] = all;
      if (first === undefined) return false;
      const way = madeOf(
        all.flatMap(({ placed, path }) => wayOnSheet(placed) ?? waysOfPath(path) ?? []),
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
    /**
     * Cuts all of them where their edges cross. Each piece becomes a shape that looks as the one in front there did, and
     * the largest of those keeps the text and the lines of it.
     */
    divideForms(): void {
      const all = forms();
      if (all.length === 0) return;
      const cells = dividedForms(all.map(({ path }) => path));
      const made: ThingId[] = [];
      const next = all.reduce((page, { placed }, i) => {
        const { id, look } = placed.shape;
        const [first, ...others] = cells
          .filter(({ top }) => top === i)
          .map(({ way }) => ({ way, size: spaceOf(way) }))
          .toSorted((a, b) => b.size - a.size);
        if (first === undefined) return removed(page, [id]);
        made.push(id);
        const cut = others.reduce((before, { way }) => {
          const twin = withTwin(before, placed, { way, look });
          made.push(twin.id);
          return twin.page;
        }, page);
        return reshaped(cut, placed, first.way);
      }, editor.page());
      editor.edit(() => next, { select: made });
    },
  };
}
const spaceOf = (way: Way): number => {
  const { width, height } = boundsOfWay(way);
  return width * height;
};
const NO_FORM: ReadonlySet<string> = new Set(['text', 'line', 'image', 'icon', 'group']);
