/** Kits in the editor: made out of another drawing, taken into this one, renewed, and taken out again. */
import { targetOf } from '../file/address';
import { kitAs } from '../file/kits';
import { thingValue } from '../file/ownWrite';
import { kitOf, type Kit, type KitSource } from '../kit';
import type { Diagram, Page, Thing } from '../model';
import { NO_STYLES } from '../style';
import { loose } from './copies';
import type { Editor } from './editor';
import { mainsOf } from './linking';

/** The thing without what it says of something that does not come along. */
function cleaned(thing: Thing, things: ReadonlySet<string>, styles: ReadonlySet<string>): Thing {
  const known = (id: string | undefined): string | undefined =>
    id !== undefined && styles.has(id) ? id : undefined;
  const { copyOf, styled, link } = thing;
  const target = targetOf(link);
  return {
    ...thing,
    copyOf: copyOf !== undefined && things.has(copyOf) ? copyOf : undefined,
    styled: styled && {
      fill: known(styled.fill),
      stroke: known(styled.stroke),
      color: known(styled.color),
      text: known(styled.text),
    },
    // The pages stay behind
    link: target !== undefined && 'page' in target ? undefined : link,
  };
}

/** The components of a drawing with all that lies in them, and its styles. What it has from kits itself is left out. */
export function kitFrom({ id, name, diagram }: KitSource): Kit {
  const mains = mainsOf({ pages: diagram.pages });
  const taken = new Set<string>();
  const things = diagram.pages.flatMap((page) => {
    // Pages of a file may hold the same ids: the first one counts
    const here = mains.filter(
      (main) => main.page === page.id && [...main.ids].every((one) => !taken.has(one)),
    );
    const inside = new Set(here.flatMap((main) => [...main.ids]));
    for (const one of inside) taken.add(one);
    const all = loose(
      page,
      here.map(({ shape }) => shape.id),
    );
    return all.filter((thing) => inside.has(thing.id));
  });
  const { styles = NO_STYLES } = diagram;
  const known = new Set([...styles.colors, ...styles.texts].map((style) => style.id));
  return kitOf({ id, name, styles, things: things.map((thing) => cleaned(thing, taken, known)) });
}
const made = new WeakMap<Diagram, Kit>();
/** The same, once for each drawing that an app gives. */
export function kitOnce(source: KitSource): Kit {
  const before = made.get(source.diagram);
  if (before?.id === source.id && before.name === source.name) return before;
  const next = kitFrom(source);
  made.set(source.diagram, next);
  return next;
}
export const isBareKit = ({ page, styles }: Kit): boolean =>
  page.things.length < 2 && styles.colors.length + styles.texts.length === 0;

/** One that was read from a file may name the same parts in another order. */
const inOrder = (_: string, value: unknown): unknown =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).toSorted(([a], [b]) => (a < b ? -1 : 1)))
    : value;
const texts = new WeakMap<Kit, string>();
function textOf(kit: Kit): string {
  const text = texts.get(kit) ?? JSON.stringify(kitAs(kit, thingValue), inOrder);
  texts.set(kit, text);
  return text;
}
/** A kit as a list shows it. */
export type KitState = {
  /** As the drawing has it, or as the app offers it. */
  readonly kit: Kit;
  readonly isTaken: boolean;
  /** What the app offers, where the drawing has it in another version. */
  readonly newer: Kit | undefined;
};

export function kitCommands(editor: Editor) {
  let offered: readonly Kit[] = [];
  const kitsNow = (): readonly Kit[] => editor.diagram().kits ?? [];
  const put = (kits: readonly Kit[]): void => {
    editor.editAll((diagram) => ({ ...diagram, kits: kits.length === 0 ? undefined : kits }));
  };
  return {
    /** The kits of the drawing after those that the app offers. */
    kits(offers: readonly Kit[] = offered): KitState[] {
      const taken = new Map(kitsNow().map((kit) => [kit.id, kit]));
      const known = new Set(offers.map(({ id }) => id));
      return [
        ...offers.map((kit): KitState => {
          const own = taken.get(kit.id);
          if (own === undefined) return { kit, isTaken: false, newer: undefined };
          const isSame = own === kit || textOf(own) === textOf(kit);
          return { kit: own, isTaken: true, newer: isSame ? undefined : kit };
        }),
        ...kitsNow()
          .filter(({ id }) => !known.has(id))
          .map((kit): KitState => ({ kit, isTaken: true, newer: undefined })),
      ];
    },
    /** Kits that come into the drawing as soon as something of them is put on a page. */
    offerKits(kits: readonly Kit[]): void {
      offered = kits;
    },
    /** Takes a kit into the drawing, in place of the one with its id: copies and things follow the new one. */
    takeKit(kit: Kit): void {
      const kits = kitsNow();
      const isKnown = kits.some(({ id }) => id === kit.id);
      put(isKnown ? kits.map((one) => (one.id === kit.id ? kit : one)) : [...kits, kit]);
    },
    /** What is a copy of something in it stays, as a normal shape. */
    removeKit(id: string): void {
      put(kitsNow().filter((kit) => kit.id !== id));
    },
    /** Whether the id is one of a component in an offered kit. */
    isOffered: (id: string): boolean =>
      offered.some(({ page }) => mainsOf({ pages: [page] }).some(({ shape }) => shape.id === id)),
    /** The kits that the drawing needs for what is on the page. */
    kitsFor(page: Page): Diagram['kits'] {
      const kits = kitsNow();
      const known = new Set(kits.map(({ id }) => id));
      const named = new Set(page.things.map(({ copyOf }) => copyOf));
      const more = offered.filter(
        (kit) => !known.has(kit.id) && kit.page.things.some(({ id }) => named.has(id)),
      );
      return more.length === 0 ? editor.diagram().kits : [...kits, ...more];
    },
  };
}
