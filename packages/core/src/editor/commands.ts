/** What the buttons and the keys do. */
import { grow, holdsBox, middle, type Point } from '../canvas/geometry';
import { onGrid } from '../canvas/grid';
import { neighbor } from '../canvas/selection';
import { fitted, nextStep, reveal, toSheet, zoomedAt, type Size, type View } from '../canvas/view';
import type { CommentPlace } from '../comment';
import { newLine, routeFor } from '../file/fresh';
import { richOf, type Page, type Shape, type Thing } from '../model';
import { familyOf, type Placed } from '../shapes/place';
import { spotOf } from '../shapes/tables';
import { addingCommands } from './adding';
import { arranging } from './arranging';
import { bendCommands } from './bending';
import { cellTextsOf, tableWith } from './cellTexts';
import { combineCommands } from './combining';
import { componentCommands } from './components';
import { containerAt, containing, rehomed, standingIn } from './containers';
import { continuedTo } from './continuing';
import { copiedInto, fromClipboard, toClipboard, topmost } from './copies';
import { cropCommands } from './cropping';
import { boxAt } from './drags';
import type { Editor } from './editor';
import { inserted, moved, ordered, type Place, type Side } from './edits';
import { readCommands } from './inspecting';
import { kindCommands } from './kinds';
import { kitCommands } from './kits';
import { lineTextCommands } from './lineTexts';
import { mainsOf } from './linking';
import { linkCommands, type Lead } from './links';
import { lookCommands } from './looks';
import { freshShape, pastedText, sizeOf } from './newShapes';
import { outlineCommands } from './outline';
import { pageCommands } from './pages';
import { pasteInto } from './pasting';
import { meant } from './picking';
import { spotOfComment } from './pins';
import { portCommands } from './portEdits';
import { replaceCommands } from './replacing';
import { shapeCommands } from './shaping';
import { AWAY } from './sideArrows';
import { sightOf } from './sight';
import { slideCommands } from './slides';
import { slotAt, slotted, stacking, steppedInStack } from './stacks';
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
  const tables = tableCommands(editor);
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
  const show = (gap?: number): void => {
    const box = editor.bounds(editor.selection());
    const { view } = editor.state();
    if (box !== undefined && screen().width > 0) setView(reveal(view, box, screen(), gap));
  };
  /** Moves it just as far as is needed to see where a comment is. */
  const showComment = (place: CommentPlace): void => {
    const spot = spotOfComment(editor.scene(), place);
    if (spot === undefined || screen().width === 0) return;
    const { view } = editor.state();
    setView(reveal(view, { ...spot, width: 0, height: 0 }, screen(), 40));
  };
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
  /** Shows everything, not larger than it is. */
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
      // Below a slide it would be out of it
      all === undefined || box === undefined || editor.page().slide !== undefined
        ? ZERO
        : { x: all.x - box.x, y: all.y + all.height + APART - box.y };
    put({ page: moved(page, ids, by), ids });
  };

  /** The chosen cells, which stay when their texts are taken away. */
  const tabled = (): string[] => {
    const { family } = editor.scene();
    return editor.selection().filter((id) => spotOf(family, family.byId.get(id)) !== undefined);
  };

  const adding = {
    withNew,
    put,
    add,
    show,
    bring,
    sight: () => sightOf(editor.state().view, screen()),
  };
  const pasting = pasteInto(editor, { ...adding, isMain });

  return {
    ...addingCommands(editor, adding),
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
    ...slideCommands(editor, fit),
    ...standardCommands(editor),
    ...styleCommands(editor),
    ...tables,
    ...tagCommands(editor),
    ...tellingCommands(editor, (things) => stampBelow(things)),
    ...variantCommands(editor, show),
    show,
    order,
    add,
    withNew,
    stampBelow,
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
      // With the arrows beside it
      show(2 * AWAY);
    },
    copied: (): string | undefined =>
      editor.selection().length === 0
        ? undefined
        : toClipboard(editor.page(), editor.selection(), editor.layer()),
    /** Puts a copied text on the page: at the point, or else in sight. */
    async paste(text: string, point?: Point): Promise<void> {
      const things = await fromClipboard(text);
      if (things === undefined) {
        const lines = text.replaceAll('\r\n', '\n').replaceAll(/^\n+|\n+$/gu, '');
        const clean = lines.trim();
        if (clean === '' || tables.fillCells(lines)) return;
        const fresh = tableWith(cellTextsOf(lines)) ?? [pastedText(made('text', center()), clean)];
        if (point === undefined) pasting(fresh);
        else add(fresh, point);
      } else if (point === undefined) pasting(things);
      else add(things, point);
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
    showComment,
    /** After its height has changed: what was in the middle when it was `times` as high is there again. */
    keepMiddle(times: number): void {
      const { x, y, scale } = editor.state().view;
      setView({ scale, x, y: y + ((times - 1) * screen().height) / 2 / scale });
    },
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
