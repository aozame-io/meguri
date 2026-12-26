import { newShape } from '../file/fresh';
/** What else is made of a form: its line as a form, a larger or smaller one, one with fewer points, or parts of it. */
import { plain, type Page, type Shape } from '../model';
import { combined } from '../shapes/combine';
import { boundsOfWay, pathOfWay, type Way } from '../shapes/knots';
import { cutWay, dashedWays, joinedWays, ringed, ringsOfWay } from '../shapes/parting';
import { isLocked, type Placed } from '../shapes/place';
import { simplified } from '../shapes/simplifying';
import { grownForm, strokeForm } from '../shapes/stroking';
import type { Editor } from './editor';
import { patched, removed, retied } from './edits';
import { only, outlined, shapedIn } from './shaping';
import { reshaped, wayOnSheet } from './ways';

type Formed = { readonly placed: Placed; readonly way: Way };

/** The line of a shape as a form, with its dashes, on the side of the edge where it lies. */
function lineForm({ placed: { shape }, way }: Formed): Way | undefined {
  const { strokeWidth, dash, dashStays, border } = shape.look;
  const place = way.closed ? border?.place : undefined;
  const line = {
    width: place === undefined ? strokeWidth : strokeWidth * 2,
    cap: border?.cap,
    join: border?.join,
  };
  const by = dashStays === true ? 1 : Math.max(1, strokeWidth);
  const parts = dashedWays(
    way,
    dash.map((length) => length * by),
  );
  const forms = parts.length > 1 && dash.length > 0 ? parts : [way];
  const whole = ringed(
    forms.flatMap((part) => {
      const form = strokeForm(part, line);
      return form === undefined ? [] : ringsOfWay(form);
    }),
  );
  if (whole === undefined || place === undefined) return whole;
  return combined(
    [pathOfWay(whole), pathOfWay(way)],
    place === 'inside' ? 'intersect' : 'subtract',
  );
}

/** Whether something of a shape would still be seen without its line. */
const hasMore = ({ look, text }: Shape): boolean =>
  look.fill !== undefined ||
  look.gradient !== undefined ||
  (look.paints ?? []).length > 0 ||
  plain(text) !== '';
/** The look of a form that was the line of a shape. */
const filledAs = ({ look }: Shape): Shape['look'] => ({
  ...look,
  fill: look.stroke,
  gradient: undefined,
  paints: undefined,
  stroke: undefined,
  dash: [],
  border: undefined,
});
/** A shape of the same place and look right before that one, along another way. */
export function withTwin(
  page: Page,
  placed: Placed,
  { way, look }: Pick<Shape, 'look'> & { way: Way },
) {
  const { shape } = placed;
  const fresh = newShape('rectangle', shape.parent ?? '', shape.box);
  const twin: Shape = { ...fresh, rotation: shape.rotation, look };
  const things = page.things.flatMap((thing) => (thing.id === shape.id ? [thing, twin] : [thing]));
  return { page: reshaped({ ...page, things }, { ...placed, shape: twin }, way), id: twin.id };
}

export function carveCommands(editor: Editor) {
  /** The chosen shape with its points, whether it goes by them already or not. */
  const formed = (): Formed | undefined => {
    const placed = only(editor);
    if (placed === undefined || editor.state().fixed) return undefined;
    if (isLocked(editor.scene().family, placed.shape)) return undefined;
    const way = wayOnSheet(placed);
    return way === undefined ? outlined(editor) : { placed, way };
  };
  /** Several open ones, from the back to the front. */
  const openOnes = (): Formed[] => {
    const { family, order, placed } = editor.scene();
    const chosen = new Set(editor.selection());
    if (editor.state().fixed || chosen.size < 2) return [];
    const found = order.flatMap((thing) => {
      const at = chosen.has(thing.id) ? placed.get(thing.id) : undefined;
      if (at?.shape.way === undefined || at.shape.way.closed || isLocked(family, thing)) return [];
      const way = wayOnSheet(at);
      return way === undefined || way.starts !== undefined ? [] : [{ placed: at, way }];
    });
    return found.length === chosen.size ? found : [];
  };
  const put = ({ placed }: Formed, way: Way): void => {
    editor.edit((page) => reshaped(page, placed, way));
    // Which of the points was chosen says nothing about the new ones
    if (editor.state().shaping !== undefined)
      editor.set({ shaping: { id: placed.shape.id, knot: undefined } });
  };
  const canFormLine = (): boolean => {
    const { look } = formed()?.placed.shape ?? {};
    return look?.stroke !== undefined && look.strokeWidth > 0 && look.border?.sides === undefined;
  };
  return {
    canFormLine,
    /**
     * The line of the shape becomes a filled form. A shape that has more than its line keeps that, and the form is a new
     * one before it.
     */
    formLine(): void {
      const now = formed();
      const way = now !== undefined && canFormLine() ? lineForm(now) : undefined;
      if (now === undefined || way === undefined) return;
      const { placed } = now;
      const { shape } = placed;
      const look = filledAs(shape);
      editor.set({ shaping: undefined });
      if (!hasMore(shape)) {
        editor.edit((page) => {
          const next = reshaped(page, placed, way);
          return patched(next, [shape.id], (thing) =>
            thing.kind === 'shape' ? { ...thing, look } : thing,
          );
        });
        return;
      }
      const { page, id } = withTwin(editor.page(), placed, { way, look });
      const plainer = patched(page, [shape.id], (thing) =>
        thing.kind === 'shape' ? { ...thing, look: { ...thing.look, stroke: undefined } } : thing,
      );
      editor.edit(() => plainer, { select: [id] });
    },
    canGrow: (): boolean => formed()?.way.closed === true,
    /** Larger by so much on every side, or smaller with less than 0. Says whether something was left. */
    grow(by: number): boolean {
      const now = formed();
      if (now?.way.closed !== true) return true;
      const way = grownForm(now.way, by, now.placed.shape.look.border?.join);
      if (way !== undefined && way !== now.way) put(now, way);
      return way !== undefined;
    },
    /** With fewer points, as far as it looks nearly the same. Says whether there was one too many. */
    simplify(): boolean {
      const now = formed();
      if (now === undefined) return false;
      const { width, height } = boundsOfWay(now.way);
      const way = simplified(now.way, Math.max(0.25, Math.max(width, height) / 200));
      if (way.knots.length >= now.way.knots.length) return false;
      put(now, way);
      return true;
    },
    canCut(index: number): boolean {
      const now = shapedIn(editor);
      return now !== undefined && cutWay(now.way, index) !== undefined;
    },
    /** A closed one opens at that point. An open one becomes two shapes. */
    cutAt(index: number): void {
      const now = shapedIn(editor);
      const [first, second] = now === undefined ? [] : (cutWay(now.way, index) ?? []);
      if (now === undefined || first === undefined) return;
      const { placed } = now;
      const { id, look } = placed.shape;
      const { page } =
        second === undefined
          ? { page: editor.page() }
          : withTwin(editor.page(), placed, { way: second, look });
      editor.edit(() => reshaped(page, placed, first));
      editor.set({ shaping: { id, knot: second === undefined ? 0 : index } });
    },
    canJoin: (): boolean => openOnes().length > 0,
    /** Several open ones become one, joined where their ends are the closest. It keeps the look of the one furthest back. */
    joinWays(): void {
      const all = openOnes();
      const [first, ...others] = all;
      const way = joinedWays(all.map((one) => one.way));
      if (first === undefined || way === undefined) return;
      const { id } = first.placed.shape;
      const gone = others.map(({ placed }) => placed.shape.id);
      editor.edit((page) => removed(retied(reshaped(page, first.placed, way), gone, id), gone), {
        select: [id],
      });
    },
  };
}
