/**
 * Goes through a drawing along its lines: one shape in sight with what is joined with it, and a press on another one
 * goes on to that. The drawing itself stays as it is.
 */
import type { Formulas } from '../draw/formulas';
import { sceneOf } from '../draw/scene';
import { measuring } from '../draw/text';
import type { Screens } from '../editor/screens';
import { createStage, type Stage } from '../editor/stage';
import type { StageOptions } from '../editor/stageOptions';
import { plain, type Diagram, type Page } from '../model';
import { familyOf } from '../shapes/place';
import { busiest, joinsOf, type Way } from './joins';
import { askedBy, nearbyPage, reachedFrom } from './nearby';

export type ExplorerOptions = {
  readonly page: Page;
  /** The id of the shape to begin with, or of something in it. Left out, the one with the most lines. */
  readonly start?: string | undefined;
  /** What the sign says that stands for the shapes that were left out. */
  readonly more?: ((count: number) => string) | undefined;
  readonly screens?: Screens | undefined;
  /** What paints it, as in the options of the editor. */
  readonly paints?: StageOptions['paints'];
  readonly formulas?: Formulas | undefined;
  /** Another shape or more of them are shown, or another one is chosen with the keyboard. */
  readonly onChange?: () => void;
};
export type Explorer = {
  /** The shape that all is seen from; `undefined` when no line of the page joins two shapes. */
  readonly now: () => { readonly id: string; readonly name: string } | undefined;
  /** How many shapes one line leads to from there, and how many lead there. */
  readonly counts: () => { readonly in: number; readonly out: number };
  readonly go: (id: string) => void;
  readonly canGoBack: () => boolean;
  readonly back: () => void;
  /** How many lines away from it shapes are shown: 1 at first. */
  readonly levels: () => number;
  /** Whether there are more shapes further away. */
  readonly canGrow: () => boolean;
  readonly setLevels: (levels: number) => void;
  readonly way: () => Way;
  readonly setWay: (way: Way) => void;
  /** The drawing on the screen. */
  readonly stage: Stage;
  readonly destroy: () => void;
};

/** Whether there is anything to go through. */
export const hasJoins = ({ things }: Page): boolean =>
  things.some(
    (thing) =>
      thing.kind === 'line' &&
      thing.from.thing !== undefined &&
      thing.to.thing !== undefined &&
      thing.from.thing !== thing.to.thing,
  );

/** Fills `host`, which the page gives a size. */
export function createExplorer(host: HTMLElement, options: ExplorerOptions): Explorer {
  const { page, more = (count) => `+${String(count)}`, onChange } = options;
  const scene = sceneOf(page, { measure: measuring(host.ownerDocument), live: false });
  const joins = joinsOf(scene);
  const isJoined = (id: string | undefined): id is string =>
    id !== undefined && joins.beside(id, 'both').length > 0;
  const chosen = scene.family.byId.get(options.start ?? '');
  const wanted = joins.whole(chosen?.kind === 'line' ? chosen.from.thing : chosen?.id);
  const first = isJoined(wanted) ? wanted : busiest(joins);
  let way: Way = 'both';
  let levels = 1;
  let past: readonly string[] = first === undefined ? [] : [first];
  let opened: ReadonlySet<string> = new Set();
  const at = (): string | undefined => past.at(-1);
  const reached = () => reachedFrom(joins, { start: at() ?? '', levels, way, opened });
  let seen = reached();
  const drawn = (): Diagram => ({
    pages: [first === undefined ? { ...page, things: [] } : nearbyPage(scene, joins, seen, more)],
    kept: undefined,
  });

  /** What a press on a thing does; nothing on the one that is in sight already, and on lines. */
  const lead = (id: string): (() => void) | undefined => {
    const family = familyOf(stage.editor.page().things);
    let top = family.byId.get(id);
    // oxlint-disable-next-line no-restricted-syntax -- goes up from parent to parent
    for (let next = top; next?.kind === 'shape'; next = family.byId.get(next.parent ?? ''))
      top = next;
    if (top?.kind !== 'shape' || top.id === at()) return undefined;
    const { id: whole } = top;
    const asked = askedBy(whole);
    if (asked === undefined) return seen.ids.has(whole) ? () => go(whole) : undefined;
    return () => {
      opened = new Set([...opened, asked]);
      show();
    };
  };
  let told: readonly unknown[] = [];
  const stage = createStage(host, {
    diagram: drawn(),
    fixed: true,
    paints: options.paints,
    lead,
    ...(options.screens === undefined ? {} : { screens: options.screens }),
    onState() {
      const next = [stage.editor.page(), stage.editor.selection()];
      if (next.every((value, i) => value === told[i])) return;
      told = next;
      onChange?.();
    },
  });
  const { editor, commands } = stage;
  if (options.formulas !== undefined) editor.setFormulas(options.formulas);
  const mark = (): void => {
    const id = at();
    if (id !== undefined) editor.select([id]);
    commands.fit();
  };
  function show(): void {
    seen = reached();
    editor.open(drawn());
    mark();
    onChange?.();
  }
  function go(id: string): void {
    const whole = joins.whole(id);
    if (!isJoined(whole) || whole === at()) return;
    past = [...past, whole];
    show();
  }
  const stop = new AbortController();
  // In a window, Escape is to close that at once, and not first to take the mark away
  host.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape' && event.target === host) event.stopImmediatePropagation();
    },
    { capture: true, signal: stop.signal },
  );
  const resize = new ResizeObserver(() => commands.fit());
  resize.observe(host);
  mark();
  stage.appear();

  return {
    now() {
      const placed = scene.placed.get(at() ?? '');
      if (placed === undefined) return undefined;
      const { shape, said } = placed;
      return {
        id: shape.id,
        name: plain(said?.text ?? shape.text)
          .replaceAll('\n', ' ')
          .trim(),
      };
    },
    counts: () => ({
      in: joins.beside(at() ?? '', 'in').length,
      out: joins.beside(at() ?? '', 'out').length,
    }),
    go,
    canGoBack: () => past.length > 1,
    back() {
      if (past.length < 2) return;
      past = past.slice(0, -1);
      show();
    },
    levels: () => levels,
    canGrow: () => seen.goesOn,
    setLevels(next) {
      const wished = Math.max(1, Math.round(next));
      if (wished === levels) return;
      levels = wished;
      show();
    },
    way: () => way,
    setWay(next) {
      if (next === way) return;
      way = next;
      show();
    },
    stage,
    destroy() {
      stop.abort();
      resize.disconnect();
      stage.destroy();
    },
  };
}
