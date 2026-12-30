/** What the elements of a page are called, what a press on them does, and which lines lie on the screens. */
import type { Scene } from '../draw/scene';
import type { Doing } from '../play/doings';
import type { View } from '../play/views';
import { around } from '../shapes/place';
import type { Gathered } from './gathering';
import { nameOfShape, naming, slugOf } from './names';
import type { Wired } from './script';

/** Whether it does something here. What only sets a value has nothing to set. */
const isDone = ({ does }: Doing): boolean => does.some((act) => !('set' in act));
/** Neither with a key nor by itself. */
export const isForPointer = ({ trigger }: Doing): boolean =>
  trigger?.on !== 'key' && trigger?.on !== 'wait';
/** An address outside, and nothing else. */
export const linkOf = (doings: readonly Doing[]): string | undefined => {
  const [only, ...others] = doings.flatMap(({ does }) => does);
  return others.length === 0 && only !== undefined && 'visit' in only ? only.visit : undefined;
};

/** The shapes that a press on them is for, or something else that a pointer does. */
export const pressedIn = (view: View, screens: readonly string[]): ReadonlySet<string> =>
  new Set(
    screens.flatMap((screen) =>
      view
        .doings(screen)
        .filter((doing) => isDone(doing) && isForPointer(doing) && doing.at !== screen)
        .map(({ at }) => at),
    ),
  );

export type Wiring = {
  /** What the script speaks of, by the ids in the drawing. */
  readonly names: ReadonlyMap<string, string>;
  readonly doingsAt: ReadonlyMap<string, readonly Doing[]>;
  readonly wired: readonly Wired[];
  /** The lines that are drawn, by what they lie in. */
  readonly linesIn: ReadonlyMap<string, readonly string[]>;
};
export function wiringOf(scene: Scene, view: View, { screens, family }: Gathered): Wiring {
  // What the script speaks of has a name in the page, the screens first
  const nameFor = naming();
  nameFor('app');
  const names = new Map<string, string>();
  const giveName = (id: string, label?: string): void => {
    const shape = family.byId.get(id);
    if (names.has(id) || shape?.kind !== 'shape') return;
    const name = nameOfShape(shape);
    names.set(id, nameFor(name === 'box' && label !== undefined ? slugOf(label) : name));
  };
  screens.forEach((id) => {
    const shape = family.byId.get(id);
    if (shape?.kind !== 'shape') return;
    const name = nameOfShape(shape);
    names.set(id, nameFor(name === 'box' ? 'screen' : name, 'screen'));
  });
  const doingsAt = new Map<string, readonly Doing[]>();
  const wired: Wired[] = [];
  const moving = new Set<string>();
  screens.forEach((screen) => {
    view.prototype.from(screen).forEach(({ line, to }) => {
      moving.add(line);
      giveName(to);
    });
    const all = view.doings(screen).filter(isDone);
    all.forEach((doing) => {
      doingsAt.set(doing.at, [...(doingsAt.get(doing.at) ?? []), doing]);
    });
    all.forEach((doing) => {
      if (doing.at !== screen && linkOf(doingsAt.get(doing.at) ?? []) !== undefined) return;
      giveName(doing.at, doing.label);
      const [on, at] = [names.get(screen), names.get(doing.at)];
      if (on !== undefined && at !== undefined) wired.push({ screen: on, at, doing });
    });
  });

  /** The lines that are drawn on a screen, by what they lie in. One that leads on is none of the picture. */
  const linesIn = new Map<string, string[]>();
  scene.lines.values().forEach(({ line }) => {
    if (moving.has(line.id)) return;
    const home =
      around(scene.family, line).find(({ id }) => family.byId.has(id))?.id ??
      screens.find((screen) => view.prototype.inside(screen).includes(line.id));
    if (home !== undefined) linesIn.set(home, [...(linesIn.get(home) ?? []), line.id]);
  });
  return { names, doingsAt, wired, linesIn };
}
