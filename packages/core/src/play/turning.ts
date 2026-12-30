/**
 * What happens to components while the screens are tried: a press makes a copy another variant for good, and the pointer
 * over it for as long as it is there. The drawing itself does not change.
 */
import { NO_THING, type ThingId } from '../brands';
import type { Measure } from '../draw/text';
import { nameOf } from '../editor/componentNames';
import { mainsOf, type Main, type Pages } from '../editor/linking';
import { withStyles } from '../editor/restyling';
import { settled } from '../editor/settling';
import type { Turn } from '../editor/variants';
import { originIn, switched } from '../editor/varying';
import { plain, type Diagram, type Page, type Thing } from '../model';
import { around, familyOf, withInner } from '../shapes/place';
import { NO_STYLES, type Styles } from '../style';

const turnsAtAll = ({ shape: { component } }: Main): boolean =>
  component?.set !== undefined && (component.press !== undefined || component.hover !== undefined);

/** Components with variants on the page as copies of themselves: they do there what their copies do. */
export function asCopies(page: Page, among?: ReadonlySet<string>): Page {
  const inside = withInner(
    familyOf(page.things),
    page.things.flatMap((thing) =>
      thing.kind === 'shape' && thing.component?.set !== undefined && among?.has(thing.id) !== false
        ? [thing.id]
        : [],
    ),
  );
  if (inside.size === 0) return page;
  const things = page.things.map((thing): Thing => {
    if (!inside.has(thing.id)) return thing;
    const own = { copyOf: thing.id, role: undefined };
    return thing.kind === 'shape'
      ? { ...thing, ...own, component: undefined }
      : { ...thing, ...own };
  });
  return { ...page, things };
}

/** Whether a page has something that a press or the pointer makes another variant. */
export function hasTurns(diagram: Pages, page: Page): boolean {
  if (!mainsOf(diagram).some(turnsAtAll)) return false;
  const originOf = originIn(diagram);
  return asCopies(page).things.some((thing) => {
    const main = originOf(thing);
    return main !== undefined && turnsAtAll(main);
  });
}

/** The parts of a drawing that count while it is tried. */
export type Played = Pages & Partial<Pick<Diagram, 'styles' | 'kits'>>;

/** What the copies of components become, by a press or under the pointer. */
export function turnsIn(diagram: Played) {
  const mains = new Map(mainsOf(diagram).map((main) => [main.shape.id, main]));
  return {
    mains,
    originOf: originIn(diagram),
    targetOf: (main: Main | undefined, by: Turn): Main | undefined => {
      const component = main?.shape.component;
      const to = mains.get(component?.[by] ?? NO_THING);
      return component?.set !== undefined && to?.shape.component?.set === component.set
        ? to
        : undefined;
    },
  };
}

export function turningOf(diagram: Played, page: Page, measure: Measure) {
  const knownIn = (all: Played) => ({
    diagram: all,
    styles: all.styles ?? NO_STYLES,
    ...turnsIn(all),
  });
  const beginning = knownIn(diagram);
  /** With the values that the styles have by now. */
  let now = beginning;
  const first = [...beginning.mains.values()].some(turnsAtAll) ? asCopies(page) : page;
  /** With what was pressed. */
  let base = first;
  /** What the pointer is over, from the outside in. */
  let over: readonly ThingId[] = [];
  let shown = base;

  const mainIn = (at: Page, id: string): Main | undefined => {
    const thing = familyOf(at.things).byId.get(id);
    return thing?.kind === 'shape' ? now.originOf(thing) : undefined;
  };
  const targetOf = (main: Main | undefined, by: Turn): Main | undefined => now.targetOf(main, by);
  /** The same step gives the same page: what is new on it would else have another id each time. */
  const made = new WeakMap<Page, Map<string, Page>>();
  const turned = (at: Page, id: ThingId, to: Main | undefined): Page => {
    const from = mainIn(at, id);
    if (from === undefined || to === undefined || from === to) return at;
    const known = made.get(at) ?? new Map<string, Page>();
    made.set(at, known);
    const key = JSON.stringify([id, to.shape.id]);
    const before = known.get(key);
    if (before !== undefined) return before;
    const next = switched(at, id, { diagram: now.diagram, from, to });
    const ready = settled(at, next, measure);
    known.set(key, ready);
    return ready;
  };
  /** Shows what there is now, and says whether that is another page than before. */
  const settle = (): boolean => {
    const before = shown;
    shown = base;
    over.forEach((id) => {
      shown = turned(shown, id, targetOf(mainIn(shown, id), 'hover'));
    });
    return shown !== before;
  };
  const pressOf = (id: string): Main | undefined => {
    const own = mainIn(base, id);
    return own && (targetOf(mainIn(shown, id), 'press') ?? targetOf(own, 'press'));
  };
  return {
    /** The page as it is now. */
    page: (): Page => shown,
    /** The same without what only the pointer does. */
    still: (): Page => base,
    /** The ids of all that a press or the pointer changes, from the back to the front. */
    living: (): ThingId[] =>
      shown === page
        ? []
        : shown.things.flatMap(({ id }) => {
            const main = mainIn(shown, id);
            const does =
              over.includes(id) ||
              pressOf(id) !== undefined ||
              targetOf(main, 'hover') !== undefined;
            return does ? [id] : [];
          }),
    /** What a press on it is called; nothing for what does not change by one. */
    pressLabel(id: ThingId): string | undefined {
      if (pressOf(id) === undefined) return undefined;
      const family = familyOf(shown.things);
      const inside = withInner(family, [id]);
      const said = shown.things
        .filter((thing) => inside.has(thing.id) && !thing.hidden)
        .map((thing) => plain(thing.text).trim())
        .filter((text) => text !== '');
      if (said.length > 0) return said.join(' ');
      const main = mainIn(base, id);
      return [main && nameOf(main), main?.shape.component?.kind].filter(Boolean).join(' ');
    },
    press(id: ThingId): boolean {
      const to = pressOf(id);
      if (to === undefined) return false;
      base = turned(base, id, to);
      settle();
      return true;
    },
    /** The pointer is over that one now, and with it over what that lies in. */
    hover(id: string | undefined): boolean {
      const family = familyOf(shown.things);
      const thing = id === undefined ? undefined : family.byId.get(id);
      const next =
        thing === undefined
          ? []
          : [thing, ...around(family, thing)].flatMap((one) =>
              one.kind === 'shape' && now.originOf(one) !== undefined ? [one.id] : [],
            );
      over = next.toReversed();
      return settle();
    },
    styles: (): Styles => now.styles,
    /** Gives the styles other values, and says whether that is another page than before. */
    restyle(styles: Styles): boolean {
      if (styles === now.styles) return false;
      const before = { ...now.diagram, pages: [...now.diagram.pages, base], kept: undefined };
      const { pages } = withStyles(before, { ...before, styles });
      base = settled(base, pages.at(-1) ?? base, measure);
      now = knownIn({ ...now.diagram, styles, pages: pages.slice(0, -1) });
      settle();
      return true;
    },
    isChanged: (): boolean => base !== first || now !== beginning,
    reset(): void {
      now = beginning;
      base = first;
      over = [];
      settle();
    },
  };
}
