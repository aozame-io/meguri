import type { Address, ThingId } from '../brands';
import { holdsBox, middle, type Point } from '../canvas/geometry';
import { neighbor } from '../canvas/selection';
import { reveal, toSheet, type Size, type View } from '../canvas/view';
import type { CommentPlace } from '../comment';
import { richOf, type Page, type Shape, type Thing } from '../model';
import { familyOf, type Placed } from '../shapes/place';
import { workflowCommands } from '../workflow/editing';
import type { WorkflowRules } from '../workflow/workflow';
import { addingCommands } from './adding';
import { arranging } from './arranging';
import { askCommands } from './asking';
import { bendCommands } from './bending';
import { combineCommands } from './combining';
import { componentCommands } from './components';
import { containerAt, containing, rehomed, standingIn } from './containers';
import { copiedInto, toClipboard, topmost } from './copies';
import { cropCommands } from './cropping';
import { dataTableCommands } from './dataTables';
import { boxAt, onGridBy } from './drags';
import type { Editor } from './editor';
import { inserted, moved, ordered, type Place } from './edits';
import { hollowBehind } from './framing';
import { growing } from './growing';
import { htmlCommands, type HtmlOptions } from './htmls';
import { readCommands } from './inspecting';
import { kindCommands } from './kinds';
import { kitCommands } from './kits';
import { lineTextCommands } from './lineTexts';
import { mainsOf } from './linking';
import { linkCommands, type Lead } from './links';
import { lookCommands } from './looks';
import { maskCommands } from './masking';
import { nearbyCommands } from './nearby';
import { freshShape, sizeOf } from './newShapes';
import { ontoLineCommands } from './ontoLine';
import { outlineCommands } from './outline';
import { pageCommands } from './pages';
import { pasteText } from './pasteText';
import { pasteInto } from './pasting';
import { meant } from './picking';
import { spotOfComment } from './pins';
/** What the buttons and the keys do. */
import { nudged } from './planning';
import { portCommands } from './portEdits';
import { replaceCommands } from './replacing';
import { rulerCommands } from './ruling';
import { scaleCommands } from './scaling';
import { severalCommands } from './several';
import { shapeCommands } from './shaping';
import { sightOf } from './sight';
import { sizing } from './sizing';
import { filled } from './slideRoom';
import { slideCommands } from './slides';
import { stacking } from './stackCommands';
import { slotAt, slotted, steppedInStack } from './stacks';
import { likeStandard, standardCommands } from './standard';
import { styleCommands } from './styles';
import { tableCommands } from './tableCommands';
import { cellsAmong, cleared, wholeTables } from './tableEdits';
import { tagCommands } from './tags';
import { tellingCommands } from './telling';
import { themeCommands } from './theming';
import { unpackCommands } from './unpacking';
import { variantCommands } from './variants';
import { wholeView } from './wholeView';
import { zoomCommands } from './zooming';

export type CommandOptions = Pick<HtmlOptions, 'only' | 'onHtml'> & {
  /** The size of the canvas on the screen. */
  screen: () => Size;
  /** What a new text says until it is typed over. */
  newText: () => string;
  visit: (address: Address) => void;
  lead?: Lead | undefined;
  isCalm?: (() => boolean) | undefined;
  /** What steps the workflows of the app have, when it has some. */
  workflow?: (() => WorkflowRules | undefined) | undefined;
  onDetails?: (() => void) | undefined;
};
/** What can be put on the page: a new shape by its name, or copies of things. */
export type Stamp = string | readonly Thing[];
type Copies = { readonly page: Page; readonly ids: readonly ThingId[] };
export type Commands = ReturnType<typeof createCommands>;

export function createCommands(editor: Editor, options: CommandOptions) {
  const { screen, newText } = options;
  const kits = kitCommands(editor);
  const tables = tableCommands(editor);
  const isMain = (id: ThingId): boolean =>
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
    if (box === undefined || screen().width === 0) return;
    setView(reveal(editor.state().view, box, screen(), gap));
  };
  /** Moves it just as far as is needed to see where a comment is. */
  const showComment = (place: CommentPlace): void => {
    const spot = spotOfComment(editor.scene(), place);
    if (spot === undefined || screen().width === 0) return;
    setView(reveal(editor.state().view, { ...spot, width: 0, height: 0 }, screen(), 40));
  };
  const isInSight = (...ids: readonly ThingId[]): boolean => {
    const box = editor.bounds(ids);
    return box !== undefined && holdsBox(sightOf(editor.state().view, screen()), box);
  };
  /** Shows the whole page when some of these are out of sight, or in any case. */
  const bring = (ids: readonly ThingId[], isAnyway = false): void => {
    if (editor.bounds(ids) === undefined || screen().width === 0) return;
    if (isAnyway || !isInSight(...ids)) fit();
  };
  const whole = wholeView(editor, screen);
  const { fit } = whole;
  const center = (): Point =>
    toSheet(editor.state().view, { x: screen().width / 2, y: screen().height / 2 });
  /** The things that can be chosen, from the back to the front, as the Tab key goes through them. */
  const order = (): ThingId[] => {
    const scene = editor.scene();
    const ids = scene.order.flatMap(({ id, kind }) =>
      kind === 'layer' ? [] : (meant(scene, id, []) ?? []),
    );
    return [...new Set(ids)];
  };
  const made = (shape: string, point: Point, home?: Placed): Shape => {
    const box = boxAt(editor.page(), point, sizeOf(shape));
    const fresh = likeStandard(editor, freshShape(shape, editor.layer(), box));
    const thing = shape === 'text' ? { ...fresh, text: richOf(newText()) } : fresh;
    return home === undefined ? thing : { ...standingIn(home, thing), parent: home.shape.id };
  };
  /** The page with something new on it, with its middle at the point, in a container when there is one. */
  const withNew = (what: Stamp, point: Point, home: Placed | undefined): Copies => {
    const { page, ids } = withStamp(what, point, home);
    if (home?.shape.stack === undefined) return { page, ids };
    return { page: slotted(page, ids, home.shape.id, slotAt(editor.scene(), home, point)), ids };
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
    return { page: hollowBehind(rehomed(moved(next, ids, by), ids, home?.shape.id), ids), ids };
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
      all === undefined || box === undefined || page.slide !== undefined
        ? ZERO
        : { x: all.x - box.x, y: all.y + all.height + APART - box.y };
    put({ page: filled(page, ids, editor.measure) ?? moved(page, ids, by), ids });
  };

  const adding = {
    withNew,
    put,
    add,
    show,
    bring,
    sight: () => sightOf(editor.state().view, screen()),
  };
  const telling = tellingCommands(editor, { stamp: stampBelow, isInSight, bring });
  const toAdd = addingCommands(editor, adding);
  const dataTables = dataTableCommands(editor, adding);
  const pasting = pasteInto(editor, { ...adding, isMain });

  const brought = (things: readonly Thing[], point?: Point, isTold = false): void => {
    if (point === undefined) (isTold ? stampBelow : pasting)(things);
    else add(things, point);
    show();
  };
  const htmls = htmlCommands(editor, { ...options, bring: brought });

  return {
    ...toAdd,
    ...arranging(editor),
    ...bendCommands(editor),
    ...combineCommands(editor),
    ...componentCommands(editor, show),
    ...containing(editor),
    ...cropCommands(editor),
    ...dataTables,
    ...htmls,
    ...growing(editor, {
      show,
      withNew,
      workflow: options.workflow,
      onSide: (side, id) => options.only?.() !== undefined && dataTables.referOnSide(id, side),
    }),
    ...kindCommands(editor),
    ...kits,
    ...lineTextCommands(editor, show),
    ...shapeCommands(editor),
    ...lookCommands(editor),
    ...maskCommands(editor),
    ...nearbyCommands(editor, show),
    ...ontoLineCommands(editor, adding),
    ...outlineCommands(editor),
    ...pageCommands(editor),
    ...portCommands(editor),
    ...readCommands(editor),
    ...rulerCommands(editor, center),
    ...scaleCommands(editor),
    ...severalCommands(editor),
    ...replaceCommands(editor),
    ...sizing(editor),
    ...stacking(editor),
    ...slideCommands(editor, fit),
    ...themeCommands(editor),
    ...standardCommands(editor),
    ...styleCommands(editor),
    ...tables,
    ...tagCommands(editor),
    ...telling,
    ...unpackCommands(editor),
    ...askCommands(editor),
    ...variantCommands(editor, show),
    ...workflowCommands(editor, options.workflow, { ...adding, ...toAdd }),
    ...zoomCommands(editor, screen),
    show,
    order,
    put,
    add,
    withNew,
    stampBelow,
    type(id: ThingId): void {
      const thing = editor.page().things.find((one) => one.id === id);
      if (editor.state().fixed || thing === undefined || thing.kind === 'layer') return;
      if (thing.kind === 'shape' && thing.shape === 'group') return;
      editor.select([id]);
      show();
      if (options.only?.() === undefined) editor.set({ typing: id });
      else options.onDetails?.();
    },
    remove(): void {
      if (dataTables.endRelation()) return;
      editor.edit((page) => cleared(page, editor.selection()), {
        select: cellsAmong(editor.scene().family, editor.selection()),
      });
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
      editor.edit((page) => steppedInStack(page, ids, by) ?? nudged(page, ids, by), {
        group: `nudge ${ids.join(' ')}`,
      });
      show();
    },
    arrange: (to: Place): void =>
      editor.edit((page) =>
        ordered(page, wholeTables(familyOf(page.things), editor.selection()), to),
      ),
    copied: (): string | undefined =>
      editor.selection().length === 0
        ? undefined
        : toClipboard(editor.page(), editor.selection(), editor.layer()),
    paste: pasteText({
      fillCells: (lines) => tables.fillCells(lines),
      pasteHtml: htmls.pasteHtml,
      toldIn: (text) => telling.toldIn(text, options.only?.()),
      newText: () => made('text', center()),
      bring: brought,
    }),
    ...whole,
    showComment,
    ...linkCommands(editor, { ...options, fit, bring }),
  };
}

/** Between what is on the page and what comes below it. */
const APART = 40;
const ZERO: Point = { x: 0, y: 0 };
