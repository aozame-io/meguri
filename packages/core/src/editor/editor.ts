/**
 * The state of an editor, without a screen: the drawing with its history, the page that is shown, what is chosen, and
 * what part is in sight. The canvas (stage.ts) and the panels read it and ask it to change.
 */
import type { Box, Point } from '../canvas/geometry';
import { begin, record, redo, settle, undo, type History } from '../canvas/history';
import type { Mark } from '../canvas/marks';
import type { Selection } from '../canvas/selection';
import type { Comment } from '../comment';
import { behind } from '../draw/backdrop';
import { isOwnPaper } from '../draw/dark';
import type { Formulas } from '../draw/formulas';
import { boundsOfAll, sceneOf, type Scene } from '../draw/scene';
import { withFormulas, type Measure } from '../draw/text';
import type { DrawOptions } from '../draw/thingParts';
import { newPage, type Diagram, type Page, type Thing } from '../model';
import { familyOf, placeOf } from '../shapes/place';
import { slideBox } from '../slide';
import { createVeiling, NO_VEILS } from './acting';
import { beginning, type EditorState } from './editorState';
import { named, withText } from './edits';
import { layerOf } from './layers';
import { withCopies } from './linking';
import { momentOf, withCommentsOf, type Moment } from './moments';
import { withStyles } from './restyling';
import { settled } from './settling';
import { placedAt } from './sizes';

export type { EditorState, ToolName } from './editorState';
export type EditorOptions = {
  measure: Measure;
  /** The drawing changed: once for each edit, not for every move of a drag. */
  onChange: (diagram: Diagram) => void;
  /** What is hidden on a page at first, each time that it is shown while `fixed`. */
  hidesOn?: ((page: Page) => Iterable<string>) | undefined;
  onDraw: () => void;
};
/** `kits` are those that the drawing has from then on. */
type EditOptions = { select?: Selection; group?: string; kits?: Diagram['kits'] };
export type Editor = ReturnType<typeof createEditor>;

export function createEditor(
  diagram: Diagram,
  { measure, onChange, onDraw, hidesOn }: EditorOptions,
) {
  let state: EditorState = beginning(momentOf(diagram));
  let back: { readonly by: readonly unknown[]; readonly marks: readonly Mark[] } | undefined;
  let drawing: DrawOptions = { measure, live: true, colors: 'both' };
  let scene: Scene | undefined;
  /** The page without the text that is being typed: the field shows that. */
  /** What is chosen, kept until that or the page changes: every part of the panels asks for it. */
  let chosen: { of: Page['things']; by: Selection; things: readonly Thing[] } | undefined;
  let bare: { page: Page; typing: string; shown: Page } | undefined;

  const now = (): Moment => state.history.now.value;
  const set = (change: Partial<EditorState>): void => {
    const before = now();
    state = { ...state, ...change };
    onDraw();
    if (now().diagram !== before.diagram) onChange(now().diagram);
  };
  const page = (): Page => {
    const { diagram: all, page: id } = now();
    return all.pages.find((one) => one.id === id) ?? all.pages[0] ?? newPage('Page-1');
  };
  /** Another moment that is no step to go back to: what is chosen, or which page is shown. */
  const aside = (change: Partial<Moment>): void => {
    const { history } = state;
    set({
      history: { ...settle(history), now: { value: { ...now(), ...change }, group: undefined } },
    });
  };
  const commit = (next: Partial<Moment>, group?: string): void => {
    if (state.fixed) return;
    set({ draft: undefined, history: record(state.history, { ...now(), ...next }, group) });
  };
  const withPage = (next: Page): Diagram => {
    const { diagram: all } = now();
    return { ...all, pages: all.pages.map((one) => (one.id === next.id ? next : one)) };
  };
  const step = (history: History<Moment>): void => {
    if (state.fixed) return;
    const value = withCommentsOf(history.now.value, now());
    set({
      draft: undefined,
      typing: undefined,
      history: { ...history, now: { ...history.now, value } },
    });
  };
  /** The page after an edit, in order. With the `group` of the last edit, both are one step. */
  const inOrder = (next: Page, was = page(), group?: string): Page => {
    const { past, now: last } = state.history;
    const isStep = group !== undefined && group === last.group;
    const base = isStep ? past.at(-1)?.value.diagram.pages.find(({ id }) => id === was.id) : was;
    return settled(was, next, drawing.measure, base);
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
  const seen = createVeiling(page, () => state);
  const isPlain = (): boolean => state.whitePaper || isOwnPaper(page());

  return {
    state: (): EditorState => state,
    diagram: (): Diagram => now().diagram,
    page,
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
    layer: (): string => layerOf(page(), state.layer),
    selection: (): Selection => now().selection,
    /** What is on the screen: the draft of a drag, or the page. */
    scene(): Scene {
      const { typing, scenario } = state;
      if (drawing.scenario !== scenario) {
        drawing = { ...drawing, scenario };
        scene = undefined;
      }
      let shown = state.draft ?? seen();
      if (typing !== undefined) {
        if (bare?.page !== shown || bare.typing !== typing)
          bare = { page: shown, typing, shown: withText(shown, typing, []) };
        ({ shown } = bare);
      }
      if (scene?.page !== shown) scene = sceneOf(shown, drawing, scene);
      return scene;
    },
    /** What lies behind the things. */
    behind(): readonly Mark[] {
      const { backdrop } = page();
      if (backdrop === undefined) return [];
      const all = now().diagram;
      const by = [
        backdrop,
        drawing.measure,
        'page' in backdrop ? all.pages.find(({ id }) => id === backdrop.page) : undefined,
      ];
      if (back?.by.some((one, i) => one !== by[i]) !== false)
        back = { by, marks: behind(all, page(), drawing).marks };
      return back.marks;
    },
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
      scene = undefined;
      onDraw();
    },
    /** What draws them, for a picture that is no part of the editor. */
    formulas: (): Formulas | undefined => drawing.measure.formulas,
    select(selection: Selection): void {
      if (selection !== now().selection) aside({ selection });
    },
    /** An edit of the page. Edits with the same `group`, right after each other, are one step to go back. */
    edit(change: (page: Page) => Page, options: EditOptions = {}): void {
      const next = inOrder(change(page()), page(), options.group);
      if (next === page()) {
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
      const next = inOrder(change(page()));
      if (state.fixed || next === page()) return;
      const { history } = state;
      const value = { ...now(), diagram: inStep(withPage(next)) };
      set({ history: { ...history, now: { ...history.now, value } } });
    },
    /** An edit of more than the page that is shown. */
    editAll(change: (diagram: Diagram) => Diagram, group?: string): void {
      const { diagram: before } = now();
      const next = change(before);
      if (next !== before) commit({ diagram: inStep(next) }, group);
    },
    /**
     * Changes the comments of the page, also of a drawing that is only looked at. It is no step to go back to: undo is
     * for the drawing, and would take away what somebody said.
     */
    comment(change: (comments: readonly Comment[]) => readonly Comment[]): void {
      const before = page().comments ?? [];
      const next = change(before);
      if (next === before) return;
      const comments = next.length === 0 ? undefined : next;
      aside({ diagram: withPage({ ...page(), comments }) });
    },
    /** Shows a page that is no edit yet. What is `held` stays where it is on that page. */
    draft(next: Page | undefined, held: readonly string[] = []): void {
      if (state.fixed && next !== undefined) return;
      set({ draft: next === undefined ? undefined : inHand(next, held) });
    },
    undo(): void {
      step(undo(state.history));
    },
    redo(): void {
      step(redo(state.history));
    },
    canUndo: (): boolean => state.history.past.length > 0,
    canRedo: (): boolean => state.history.future.length > 0,
    /** Another drawing, with a history of its own. */
    open(next: Diagram): void {
      state = {
        ...state,
        history: begin(momentOf(next, now().page)),
        draft: undefined,
        typing: undefined,
        veils: NO_VEILS,
        arriving: undefined,
        // Its styles and layers are not in the next one
        standard: {},
      };
      onDraw();
    },
    showPage(id: string): void {
      const next = state.fixed ? now().diagram.pages.find((one) => one.id === id) : undefined;
      const hidden = next === undefined ? [] : [...(hidesOn?.(next) ?? [])];
      const veils = new Map(hidden.map((one) => [one, { hidden: true }] as const));
      state = { ...state, veils, arriving: undefined };
      aside({ page: id, selection: [] });
    },
    addPage(name: string): void {
      const next = newPage(name);
      const { diagram: all } = now();
      commit({ diagram: { ...all, pages: [...all.pages, next] }, page: next.id, selection: [] });
    },
    renamePage(id: string, name: string): void {
      const { diagram: all } = now();
      commit({
        diagram: { ...all, pages: all.pages.map((one) => named(one, id, name)) },
      });
    },
    removePage(id: string): void {
      const { diagram: all, page: shown } = now();
      const at = all.pages.findIndex((one) => one.id === id);
      if (at === -1 || all.pages.length < 2) return;
      const pages = all.pages.filter((one) => one.id !== id);
      const next = shown === id ? (pages[Math.max(0, at - 1)]?.id ?? '') : shown;
      commit({ diagram: inStep({ ...all, pages }), page: next, selection: [] });
    },
    bounds(ids?: readonly string[]) {
      return (ids === undefined ? slideBox(page()) : undefined) ?? boundsOfAll(this.scene(), ids);
    },
    /** The same on a page that is not shown. */
    boundsIn: (other: Page, ids: readonly string[]) =>
      boundsOfAll(sceneOf(other, { measure, live: false }), ids),
    /** The way that a line would have on another state of the page. */
    wayIn: (other: Page, id: string): readonly Point[] =>
      sceneOf(other, drawing, scene).lines.get(id)?.points ?? [],
  };
}
