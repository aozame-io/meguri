/** What the buttons and the keys do. */
import { grow, holdsBox, middle, type Point } from '../canvas/geometry';
import { onGrid } from '../canvas/grid';
import { neighbor } from '../canvas/selection';
import { fitted, nextStep, reveal, toSheet, zoomedAt, type Size, type View } from '../canvas/view';
import { newLine, routeFor } from '../file/fresh';
import { richOf, type Page, type Shape, type Thing } from '../model';
import { familyOf, type Placed } from '../shapes/place';
import { spotOf } from '../shapes/tables';
import { arranging } from './arranging';
import { bendCommands } from './bending';
import { combineCommands } from './combining';
import { componentCommands } from './components';
import { containerAt, containing, rehomed, standingIn } from './containers';
import { copiedInto, copyOf, fromClipboard, toClipboard, topmost } from './copies';
import { cropCommands } from './cropping';
import { boxAt } from './drags';
import type { Editor } from './editor';
import { continuedTo, inserted, moved, ordered, type Place, type Side } from './edits';
import { readCommands } from './inspecting';
import { kindCommands } from './kinds';
import { kitCommands } from './kits';
import { lineTextCommands } from './lineTexts';
import { mainsOf } from './linking';
import { linkCommands, type Lead } from './links';
import { lookCommands } from './looks';
import { freshShape, sizeOf } from './newShapes';
import { outlineCommands } from './outline';
import { pageCommands } from './pages';
import { meant } from './picking';
import { portCommands } from './portEdits';
import { replaceCommands } from './replacing';
import { shapeCommands } from './shaping';
import { sightOf } from './sight';
import { behindInStack, slotAt, slotted, stacking, steppedInStack } from './stacks';
import { likeStandard, likeStandardLine, standardCommands } from './standard';
import { styleCommands } from './styles';
import { tableCommands } from './tableCommands';
import { cleared, wholeTables } from './tableEdits';
import { tagCommands } from './tags';
import { tellingCommands } from './telling';
import { variantCommands } from './variants';

export type CommandOptions = {
  /** The size of the canvas on the screen. */
  screen: () => Size;
  /** What a new text says until it is typed over. */
  newText: () => string;
  /** Opens an address. */
  visit: (address: string) => void;
  lead?: Lead | undefined;
};
/** What can be put on the page: a new shape by its name, or copies of things. */
export type Stamp = string | readonly Thing[];
type Copies = { readonly page: Page; readonly ids: readonly string[] };
export type Commands = ReturnType<typeof createCommands>;

export function createCommands(editor: Editor, { screen, newText, visit, lead }: CommandOptions) {
  const kits = kitCommands(editor);
  const isMain = (id: string): boolean =>
    mainsOf(editor.diagram()).some(({ shape }) => shape.id === id) || kits.isOffered(id);
  /** The page with something new on it, and the kits that this comes from. */
  const put = ({ page, ids }: Copies): void => {
    if (ids.length > 0) editor.edit(() => page, { select: ids, kits: kits.kitsFor(page) });
  };
  const setView = (view: View): void => {
    editor.set({ view });
  };
  /** Moves the sheet just as far as is needed to see what is chosen. */
  const show = (): void => {
    const box = editor.bounds(editor.selection());
    const { view } = editor.state();
    if (box !== undefined && screen().width > 0) setView(reveal(view, box, screen()));
  };
  /** Shows everything, not larger than it is. */
  /** Shows the whole page when some of these are out of sight. */
  const bring = (ids: readonly string[]): void => {
    const box = editor.bounds(ids);
    if (
      box !== undefined &&
      screen().width > 0 &&
      !holdsBox(sightOf(editor.state().view, screen()), box)
    )
      fit();
  };
  const fit = (): void => {
    const box = editor.bounds();
    const size = screen();
    if (box !== undefined && size.width > 0) setView(fitted(grow(box, 1), size));
  };
  const center = (): Point =>
    toSheet(editor.state().view, { x: screen().width / 2, y: screen().height / 2 });
  /** The things that can be chosen, from the back to the front, as the Tab key goes through them. */
  const order = (): string[] => {
    const scene = editor.scene();
    const ids = scene.order.flatMap(({ id, kind }) =>
      kind === 'layer' ? [] : (meant(scene, id, []) ?? []),
    );
    return [...new Set(ids)];
  };
  const made = (shape: string, point: Point, home?: Placed): Shape => {
    const box = boxAt(editor.page(), point, sizeOf(shape));
    const fresh = likeStandard(freshShape(shape, editor.layer(), box), editor.state().standard);
    const thing = shape === 'text' ? { ...fresh, text: richOf(newText()) } : fresh;
    return home === undefined ? thing : { ...standingIn(home, thing), parent: home.shape.id };
  };
  /** The page with something new on it, with its middle at the point, in a container when there is one. */
  const withNew = (what: Stamp, point: Point, home: Placed | undefined): Copies => {
    const { page, ids } = withStamp(what, point, home);
    if (home?.shape.stack === undefined) return { page, ids };
    const slot = slotAt(editor.scene(), home, point);
    return { page: slotted(page, ids, home.shape.id, slot), ids };
  };
  const withStamp = (what: Stamp, point: Point, home: Placed | undefined): Copies => {
    const page = editor.page();
    if (typeof what === 'string') {
      const thing = made(what, point, home);
      return { page: inserted(page, [thing]), ids: [thing.id] };
    }
    const { page: next, ids } = copiedInto(page, what, ZERO, editor.layer(), isMain);
    const box = editor.boundsIn(next, ids);
    const by = box === undefined ? ZERO : onGridBy(page, point, middle(box));
    return { page: rehomed(moved(next, ids, by), ids, home?.shape.id), ids };
  };
  /** Puts something new there, into the container that it is let go over. */
  const add = (what: Stamp, point: Point): void => {
    put(withNew(what, point, containerAt(editor.scene(), point)));
  };

  /** Things from elsewhere, below all that is on the page. */
  const stampBelow = (things: readonly Thing[]): void => {
    const { page, ids } = withNew(things, center(), undefined);
    const [all, box] = [editor.bounds(), editor.boundsIn(page, ids)];
    const by =
      all === undefined || box === undefined
        ? ZERO
        : { x: all.x - box.x, y: all.y + all.height + APART - box.y };
    put({ page: moved(page, ids, by), ids });
  };

  /** The chosen cells, which stay when their texts are taken away. */
  const tabled = (): string[] => {
    const { family } = editor.scene();
    return editor.selection().filter((id) => spotOf(family, family.byId.get(id)) !== undefined);
  };

  return {
    ...arranging(editor),
    ...bendCommands(editor),
    ...combineCommands(editor),
    ...componentCommands(editor, show),
    ...containing(editor),
    ...cropCommands(editor),
    ...kindCommands(editor),
    ...kits,
    ...lineTextCommands(editor, show),
    ...shapeCommands(editor),
    ...lookCommands(editor),
    ...outlineCommands(editor),
    ...pageCommands(editor),
    ...portCommands(editor),
    ...readCommands(editor),
    ...replaceCommands(editor),
    ...stacking(editor),
    ...standardCommands(editor),
    ...styleCommands(editor),
    ...tableCommands(editor),
    ...tagCommands(editor),
    ...tellingCommands(editor, (things) => stampBelow(things)),
    ...variantCommands(editor, show),
    show,
    order,
    add,
    withNew,
    /** Things from elsewhere, there or in the middle of what is seen. */
    stamp(things: readonly Thing[], point = center()): void {
      add(things, point);
      show();
    },
    stampBelow,
    /** A new shape in the middle of what is seen; beside another one that stands just there. */
    addToMiddle(shape: string): void {
      const page = editor.page();
      const point = center();
      let { x, y } = point;
      const placed = [...editor.scene().placed.values()];
      const isTaken = (): boolean => {
        const at = boxAt(page, { x, y }, sizeOf(shape));
        return placed.some(({ box }) => Math.abs(box.x - at.x) < 1 && Math.abs(box.y - at.y) < 1);
      };
      while (isTaken()) {
        x += 20;
        y += 20;
      }
      add(shape, { x, y });
      show();
    },
    type(id: string): void {
      const thing = editor.page().things.find((one) => one.id === id);
      if (editor.state().fixed || thing === undefined || thing.kind === 'layer') return;
      if (thing.kind === 'shape' && thing.shape === 'group') return;
      editor.select([id]);
      show();
      editor.set({ typing: id });
    },
    remove(): void {
      editor.edit((page) => cleared(page, editor.selection()), { select: tabled() });
    },
    duplicate(): void {
      const page = editor.page();
      const { gridSize } = page;
      const by = { x: gridSize, y: gridSize };
      const { now } = containing(editor).homes();
      const copy = copyOf(page, editor.selection(), by, editor.layer());
      if (copy.ids.length === 0) return;
      const next = now === undefined ? copy.page : rehomed(copy.page, copy.ids, now);
      editor.edit(() => behindInStack(next, editor.selection(), copy.ids), { select: copy.ids });
    },
    selectAll(): void {
      editor.select(order());
    },
    /** The thing after the chosen one, or before it. `false` at the end, where the keyboard may leave. */
    step(by: 1 | -1): boolean {
      const next = neighbor(order(), editor.selection(), by);
      if (next === undefined) return false;
      editor.select([next]);
      show();
      return true;
    },
    nudge(by: Point): void {
      const ids = topmost(editor.page(), editor.selection());
      editor.edit((page) => steppedInStack(page, ids, by) ?? moved(page, ids, by), {
        group: `nudge ${ids.join(' ')}`,
      });
      show();
    },
    arrange(to: Place): void {
      editor.edit((page) =>
        ordered(page, wholeTables(familyOf(page.things), editor.selection()), to),
      );
    },
    /** A copy of the chosen shape beside it, with a line to it. */
    continue(side: Side, id = editor.selection()[0]): void {
      const next =
        id === undefined
          ? undefined
          : continuedTo(editor.page(), id, side, (parent, from, to) =>
              likeStandardLine(
                newLine(parent, from, to, routeFor(editor.diagram())),
                editor.state().standard,
              ),
            );
      if (next === undefined) return;
      editor.edit(() => next.page, { select: [next.id] });
      show();
    },
    copied: (): string | undefined =>
      editor.selection().length === 0
        ? undefined
        : toClipboard(editor.page(), editor.selection(), editor.layer()),
    /** Puts a copied text on the page: at the point, or else in sight. */
    async paste(text: string, point?: Point): Promise<void> {
      const things = await fromClipboard(text);
      if (things === undefined) {
        const clean = text.replaceAll('\r\n', '\n').trim();
        if (clean === '') return;
        const thing = { ...made('text', point ?? center()), text: richOf(clean) };
        editor.edit((page) => inserted(page, [thing]), { select: [thing.id] });
        return;
      }
      const page = editor.page();
      if (point !== undefined) add(things, point);
      else if (things.some((thing) => page.things.some((one) => one.id === thing.id))) {
        // Beside the ones it was copied from
        const by = { x: page.gridSize, y: page.gridSize };
        put(copiedInto(page, things, by, editor.layer(), isMain));
      } else put(withNew(things, center(), undefined));
      show();
    },
    zoomBy(by: 1 | -1): void {
      const { view } = editor.state();
      const { width, height } = screen();
      setView(zoomedAt(view, { x: width / 2, y: height / 2 }, nextStep(view.scale, by)));
    },
    zoomTo(scale: number): void {
      const { width, height } = screen();
      setView(zoomedAt(editor.state().view, { x: width / 2, y: height / 2 }, scale));
    },
    fit,
    ...linkCommands(editor, { visit, fit, bring, lead }),
  };
}

/** Between what is on the page and what comes below it. */
const APART = 40;
const ZERO: Point = { x: 0, y: 0 };
const onGridBy = (page: Page, to: Point, from: Point): Point => ({
  x: onGrid(to.x - from.x, page.gridSize),
  y: onGrid(to.y - from.y, page.gridSize),
});
