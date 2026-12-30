/**
 * The state of an editor, without a screen: the drawing with its history, the page that is shown, what is chosen, and
 * what part is in sight. The canvas (stage.ts) and the panels read it and ask it to change.
 */
import type { ThingId } from '../brands';
import type { Box, Point } from '../canvas/geometry';
import { begin, record, redo, settle, undo, type History } from '../canvas/history';
import type { Mark } from '../canvas/marks';
import type { Selection } from '../canvas/selection';
import type { Comment } from '../comment';
import { isLet } from '../database/only';
import { isOwnPaper } from '../draw/dark';
import type { Formulas } from '../draw/formulas';
import { boundsOfAll, sceneOf, type Scene } from '../draw/scene';
import { withShown } from '../draw/shown';
import { withFormulas } from '../draw/text';
import type { DrawOptions } from '../draw/thingParts';
import { newPage, type Diagram, type Page, type Thing } from '../model';
import { familyOf, placeOf } from '../shapes/place';
import { slideBox } from '../slide';
import { createVeiling, NO_VEILS } from './acting';
import { createTimes } from './atTime';
import { createBack } from './backing';
import { fittedTables } from './dataRows';
import type { EditorOptions } from './editorOptions';
import { beginning, type EditorState } from './editorState';
import { withText } from './edits';
import { layerOf } from './layers';
import { withCopies } from './linking';
import { eachChanged, followed, momentOf, withCommentsOf, type Moment } from './moments';
import { pageEdits } from './pageEdits';
import { withPatterns } from './patternsKept';
import { withStyles } from './restyling';
import { settled } from './settling';
import { placedAt } from './sizes';

export type { EditorState, ToolName } from './editorState';
/** `kits` are those that the drawing has from then on. */
type EditOptions = { select?: Selection<ThingId>; group?: string; kits?: Diagram['kits'] };
export type Editor = ReturnType<typeof createEditor>;

export function createEditor(
  diagram: Diagram,
  { measure, onChange, onDraw, hidesOn, timeOn, only }: EditorOptions,
) {
  let state: EditorState = beginning(momentOf(diagram));
  let drawing: DrawOptions = { measure, live: true, colors: 'both' };
  let scene: Scene | undefined;
  /** What is chosen, kept until that or the page changes: every part of the panels asks for it. */
  let chosen: { of: Page['things']; by: Selection<ThingId>; things: readonly Thing[] } | undefined;
  /** The page without the text that is being typed: the field shows that. */
  let bare: { page: Page; typing: string; shown: Page } | undefined;

  const now = (): Moment => state.history.now.value;
  const set = (change: Partial<EditorState>): void => {
    const before = now();
    state = { ...state, ...change };
    onDraw();
    if (now().diagram !== before.diagram) onChange(now().diagram);
  };
  /** The page as it is drawn. */
  const drawn = (): Page => {
    const { diagram: all, page: id } = now();
    return all.pages.find((one) => one.id === id) ?? all.pages[0] ?? newPage('Page-1');
  };
  const { timed, page, changed } = createTimes(drawn, () => state);
  /** Another moment that is no step to go back to: what is chosen, or which page is shown. */
  const aside = (change: Partial<Moment>): void => {
    const { history } = state;
    const last = { value: { ...now(), ...change }, group: undefined };
    set({ history: { ...settle(history), now: last } });
  };
  const commit = (next: Partial<Moment>, group?: string): void => {
    if (state.fixed) return;
    const before = now();
    const value = { ...before, ...next };
    value.diagram = withShown(value.diagram, before.diagram);
    const isRefused = !isLet(only?.(), before.diagram, value.diagram);
    set({ draft: undefined, ...(!isRefused && { history: record(state.history, value, group) }) });
  };
  const withPage = (next: Page, { diagram: all } = now()): Diagram => ({
    ...all,
    pages: all.pages.map((one) => (one.id === next.id ? next : one)),
  });
  const step = (history: History<Moment>): void => {
    if (state.fixed) return;
    const last = { ...history.now, value: withCommentsOf(history.now.value, now()) };
    set({ draft: undefined, typing: undefined, history: { ...history, now: last } });
  };
  /** The page after an edit, in order. With the `group` of the last edit, both are one step. */
  const inOrder = (next: Page, was = drawn(), group?: string): Page => {
    const { past, now: last } = state.history;
    const isStep = group !== undefined && group === last.group;
    const base = isStep ? past.at(-1)?.value.diagram.pages.find(({ id }) => id === was.id) : was;
    const fitted = fittedTables(was, next, measure, only?.() !== undefined);
    return settled(was, withPatterns(was, fitted, measure), drawing.measure, base);
  };
  /** The drawing after an edit, on all pages: things follow their styles, and copies their components. */
  const inStep = (next: Diagram): Diagram => {
    const before = now().diagram;
    const styled = withStyles(before, next);
    const pages = styled.pages.map((one, i) => {
      const old = next.pages[i];
      return old === undefined || old === one ? one : inOrder(one, old);
    });
    const ready = styled === next ? next : { ...styled, pages };
    // A copy that has another look does not go by the style of its component
    return withStyles(
      ready,
      withCopies(before, ready, (was, is) => inOrder(is, was)),
    );
  };
  /** The same for a drag, in which some shapes stay at the pointer: a stack only keeps their places free. */
  const inHand = (next: Page, held: readonly string[]): Page => {
    const ordered = inOrder(next);
    const laid = inStep(withPage(ordered)).pages.find(({ id }) => id === next.id) ?? ordered;
    if (laid === next || held.length === 0) return laid;
    const { byId } = familyOf(next.things);
    const places = held.flatMap((id): [string, Box][] => {
      const thing = byId.get(id);
      const own = familyOf(laid.things).byId.get(id);
      if (thing?.kind !== 'shape' || own?.kind !== 'shape') return [];
      const { width, height } = own.box;
      return [[id, { ...placeOf(familyOf(next.things), thing).box, width, height }]];
    });
    return placedAt(laid, new Map(places));
  };
  const back = createBack();
  const seen = createVeiling(
    () => timed(drawn()),
    () => state,
  );
  const isPlain = (): boolean => state.whitePaper || isOwnPaper(drawn());

  return {
    state: (): EditorState => state,
    diagram: (): Diagram => now().diagram,
    page,
    /** The same where its motions begin, which is how it lies in the drawing. */
    drawn,
    /** Which page of the drawing it is, from 0. */
    place: (): number => now().diagram.pages.indexOf(drawn()),
    seen,
    /** How wide a text is on this screen. */
    measure,
    /** Whether the colors are shown as they are in the file, whatever the theme is. */
    isPlain,
    /** What the styles of the canvas go by, as its `data-` attributes. */
    signs: () => ({
      tool: state.tool,
      paper: isPlain() ? 'white' : 'theme',
      flow: state.still ? 'still' : 'on',
    }),
    layer: (): ThingId => layerOf(page(), state.layer),
    selection: (): Selection<ThingId> => now().selection,
    /** What is on the screen: the draft of a drag, or the page. */
    scene(): Scene {
      const { typing, scenario } = state;
      if (drawing.scenario !== scenario) {
        drawing = { ...drawing, scenario };
        scene = undefined;
      }
      let shown = state.draft === undefined ? seen() : timed(state.draft);
      if (typing !== undefined) {
        if (bare?.page !== shown || bare.typing !== typing)
          bare = { page: shown, typing, shown: withText(shown, typing, []) };
        ({ shown } = bare);
      }
      if (scene?.page !== shown) scene = sceneOf(shown, drawing, scene);
      return scene;
    },
    /** What lies behind the things. */
    behind: (): readonly Mark[] => back(now().diagram, drawn(), drawing),
    chosen(): readonly Thing[] {
      const { things } = page();
      const { selection } = now();
      if (chosen?.of !== things || chosen.by !== selection) {
        const ids = new Set(selection);
        chosen = { of: things, by: selection, things: things.filter(({ id }) => ids.has(id)) };
      }
      return chosen.things;
    },
    set,
    /** Draws the formulas from now on. */
    setFormulas(formulas: Formulas | undefined): void {
      drawing = { ...drawing, measure: withFormulas(measure, formulas) };
      this.renew();
    },
    /** Draws all of it anew, when something else than the drawing changed. */
    renew(): void {
      scene = undefined;
      onDraw();
    },
    /** What draws them, for a picture that is no part of the editor. */
    formulas: (): Formulas | undefined => drawing.measure.formulas,
    select(selection: Selection<ThingId>): void {
      if (selection !== now().selection) aside({ selection });
    },
    /** An edit of the page. Edits with the same `group`, right after each other, are one step to go back. */
    edit(change: (page: Page) => Page, options: EditOptions = {}): void {
      const next = inOrder(changed(change), drawn(), options.group);
      if (next === drawn()) {
        if (state.draft !== undefined) set({ draft: undefined });
        if (options.select !== undefined) aside({ selection: options.select });
        return;
      }
      const known = new Set(next.things.map((thing) => thing.id));
      const selection = (options.select ?? now().selection).filter((id) => known.has(id));
      const { kits = now().diagram.kits } = options;
      commit({ diagram: inStep({ ...withPage(next), kits }), selection }, options.group);
    },
    /** What still belongs to the last edit, as it was only known a moment later: no step of its own to go back to. */
    amend(change: (page: Page) => Page): void {
      const next = inOrder(changed(change));
      if (state.fixed || next === drawn()) return;
      const { history } = state;
      const value = { ...now(), diagram: inStep(withPage(next)) };
      set({ history: { ...history, now: { ...history.now, value } } });
    },
    /** An edit of more than the page that is shown. */
    editAll(change: (diagram: Diagram) => Diagram, group?: string): void {
      const { diagram: before } = now();
      const next = change(before);
      if (next !== before) commit({ diagram: inStep(eachChanged(before, next, inOrder)) }, group);
    },
    /**
     * Changes the comments of the page, also of a drawing that is only looked at. It is no step to go back to: undo is
     * for the drawing, and would take away what somebody said.
     */
    comment(change: (comments: readonly Comment[]) => readonly Comment[]): void {
      const before = drawn().comments ?? [];
      const next = change(before);
      if (next === before) return;
      const comments = next.length === 0 ? undefined : next;
      aside({ diagram: withPage({ ...drawn(), comments }) });
    },
    /** Shows a page that is no edit yet. What is `held` stays where it is on that page. */
    draft(next: Page | undefined, held: readonly string[] = []): void {
      if (state.fixed && next !== undefined) return;
      set({
        draft:
          next === undefined
            ? undefined
            : inHand(
                changed(() => next),
                held,
              ),
      });
    },
    undo(): void {
      step(undo(state.history));
    },
    redo(): void {
      step(redo(state.history));
    },
    canUndo: (): boolean => state.history.past.length > 0,
    canRedo: (): boolean => state.history.future.length > 0,
    /** The same drawing, changed by somebody else: a step to go back from. */
    follow: (next: Diagram): void => commit(followed(now(), next)),
    /** Another drawing, with a history of its own. */
    open(next: Diagram): void {
      state = {
        ...state,
        history: begin(momentOf(next, now().page)),
        draft: undefined,
        typing: undefined,
        veils: NO_VEILS,
        arriving: undefined,
        time: undefined,
        runs: false,
        // Its styles and layers are not in the next one
        standard: {},
      };
      onDraw();
    },
    showPage(id: string): void {
      const next = state.fixed ? now().diagram.pages.find((one) => one.id === id) : undefined;
      const hidden = next === undefined ? [] : [...(hidesOn?.(next) ?? [])];
      const veils = new Map(hidden.map((one) => [one, { hidden: true }] as const));
      // While it is edited, a timeline that is open begins anew
      const begun = state.time === undefined ? undefined : 0;
      const time = next === undefined ? begun : timeOn?.(next);
      state = { ...state, veils, arriving: undefined, time, runs: false };
      aside({ page: id, selection: [] });
    },
    ...pageEdits({ now, commit, inStep }),
    bounds(ids?: readonly ThingId[]) {
      return (ids === undefined ? slideBox(page()) : undefined) ?? boundsOfAll(this.scene(), ids);
    },
    /** The same on a page that is not shown. */
    boundsIn: (other: Page, ids: readonly ThingId[]) =>
      boundsOfAll(sceneOf(other, { measure, live: false }), ids),
    /** The way that a line would have on another state of the page. */
    wayIn: (other: Page, id: ThingId): readonly Point[] =>
      sceneOf(other, drawing, scene).lines.get(id)?.points ?? [],
  };
}
