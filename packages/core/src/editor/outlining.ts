/** Letters that become a form, whose points can be pulled and which looks the same without the font. */
import type { ThingId } from '../brands';
import { middle, turned } from '../canvas/geometry';
import type { Inking } from '../draw/inked';
import { newShape } from '../file/fresh';
import { plain, type Page, type Shape } from '../model';
import { wayAt, type Way } from '../shapes/knots';
import { isLane } from '../shapes/lanes';
import { asRuled, isLocked, type Placed } from '../shapes/place';
import { CELL } from '../shapes/tables';
import type { Editor } from './editor';
import { patched } from './edits';
import { reshaped } from './ways';

const isWritten = ({ text, textLook }: Shape): boolean =>
  textLook.unseen !== true && plain(text).trim() !== '';
/** The shape with the words and the look that are seen, which a rule or its data may have changed. */
const seenOf = (placed: Placed): Shape => {
  const { shape, said } = asRuled(placed);
  return said === undefined ? shape : { ...shape, text: said.text };
};
/** The words themselves, by which the form is found among the others. */
const nameFor = ({ name, text }: Shape): string =>
  name ?? plain(text).trim().replaceAll(/\s+/gu, ' ').slice(0, 40);
/** The color of the letters. Of several it is that of most of them. */
function colorOf({ text, textLook }: Shape): Shape['look']['fill'] {
  const counts = new Map<Shape['look']['fill'], number>();
  text.forEach((run) => {
    const color = run.color ?? textLook.color;
    counts.set(color, (counts.get(color) ?? 0) + run.text.length);
  });
  return [...counts].toSorted(([, a], [, b]) => b - a)[0]?.[0] ?? textLook.color;
}

/** The page with the form in place of the letters. A shape with more than letters keeps that, and the form lies in it. */
function outlinedOn(page: Page, placed: Placed, { way, isBare }: { way: Way; isBare: boolean }) {
  const { shape, rotation, box } = placed;
  const seen = seenOf(placed);
  const turnedWay = wayAt(way, (point) => turned(point, middle(box), rotation));
  const filled = { ...shape.look, fill: colorOf(seen), stroke: undefined };
  if (isBare) {
    const next = reshaped(page, placed, turnedWay);
    return {
      id: shape.id,
      page: patched(next, [shape.id], (thing) =>
        thing.kind === 'shape' ? { ...thing, text: [], name: nameFor(seen), look: filled } : thing,
      ),
    };
  }
  const fresh = newShape('rectangle', shape.id, { ...box, x: 0, y: 0 });
  const { opacity, mix } = shape.look;
  const form: Shape = {
    ...fresh,
    name: nameFor({ ...seen, name: undefined }),
    look: { ...fresh.look, fill: filled.fill, stroke: undefined, opacity, mix },
  };
  const things = page.things.flatMap((thing) =>
    thing.id === shape.id && thing.kind === 'shape' ? [{ ...thing, text: [] }, form] : [thing],
  );
  return {
    id: form.id,
    page: reshaped({ ...page, things }, { ...placed, shape: form }, turnedWay),
  };
}

export function outlineTextCommands(editor: Editor) {
  const lettered = (): Placed[] => {
    const { family, placed } = editor.scene();
    if (editor.state().fixed) return [];
    return editor.selection().flatMap((id) => {
      const at = placed.get(id);
      if (at === undefined || isLocked(family, at.shape) || !isWritten(at.shape)) return [];
      return isLane(at.shape) || at.shape.shape === CELL ? [] : [at];
    });
  };
  const isBare = ({ id, look, image, chart }: Shape): boolean =>
    look.fill === undefined &&
    look.gradient === undefined &&
    (look.paints ?? []).length === 0 &&
    look.stroke === undefined &&
    image === undefined &&
    chart === undefined &&
    (editor.scene().family.within.get(id) ?? []).length === 0;
  return {
    canOutlineText: (): boolean => lettered().length > 0,
    /**
     * Makes forms of the letters of the chosen shapes, as they are seen. Says whether there was one. `inking`: what
     * draws them where there is no browser.
     */
    async outlineText(inking?: Inking): Promise<boolean> {
      const { lettersAsWay } = await import('../draw/inked');
      const all = await Promise.all(
        lettered().map(async (placed) => ({
          placed,
          way: await lettersAsWay(
            editor.diagram(),
            { ...placed, shape: seenOf(placed) },
            { measure: editor.measure, inking },
          ),
        })),
      );
      const { placed: now } = editor.scene();
      const found = all.flatMap(({ placed, way }) =>
        // Drawing takes a moment, in which it may have been changed
        way !== undefined && now.get(placed.shape.id)?.shape === placed.shape
          ? [{ placed, way }]
          : [],
      );
      if (found.length === 0) return false;
      const made = found.reduce<{ page: Page; ids: ThingId[] }>(
        ({ page, ids }, { placed, way }) => {
          const next = outlinedOn(page, placed, { way, isBare: isBare(placed.shape) });
          return { page: next.page, ids: [...ids, next.id] };
        },
        { page: editor.page(), ids: [] },
      );
      editor.edit(() => made.page, { select: made.ids });
      return true;
    },
  };
}
