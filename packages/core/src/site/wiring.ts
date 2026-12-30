/** What the elements of a page are called, what a press on them does, and which lines lie on the screens. */
import type { ThingId } from '../brands';
import type { Scene } from '../draw/scene';
import type { Prototype } from '../play/moves';
import { around } from '../shapes/place';
import { isUnheld } from '../trigger';
import type { Happening, Happenings } from './events';
import type { Gathered } from './gathering';
import { nameOfShape, naming, slugOf } from './names';
import type { Wired } from './script';

/** Neither with a key nor a video, nor by itself. */
export const isForPointer = ({ trigger, isQuiet }: Happening): boolean =>
  isQuiet !== true && !isUnheld(trigger);
/** An address outside, and nothing else. */
export const linkOf = (doings: readonly Happening[]): string | undefined => {
  const [only, ...others] = doings.flatMap(({ steps, ways }) => [...steps, ...ways]);
  if (only === undefined || others.length > 0) return undefined;
  return 'visit' in only.does ? only.does.visit : undefined;
};

/** The shapes that a press on them is for, or something else that a pointer does. */
export const pressedIn = (
  happenings: Happenings,
  screens: readonly ThingId[],
): ReadonlySet<string> =>
  new Set(
    screens.flatMap((screen) =>
      happenings(screen)
        .filter((one) => isForPointer(one) && one.at !== screen)
        .map(({ at }) => at),
    ),
  );

export type Wiring = {
  /** What the script speaks of, by the ids in the drawing. */
  readonly names: ReadonlyMap<string, string>;
  readonly doingsAt: ReadonlyMap<string, readonly Happening[]>;
  readonly wired: readonly Wired[];
  /** The lines that are drawn, by what they lie in. */
  readonly linesIn: ReadonlyMap<ThingId, readonly ThingId[]>;
};
type Known = {
  readonly scene: Scene;
  readonly prototype: Prototype;
  readonly happenings: Happenings;
  readonly found: Gathered;
};
export function wiringOf({ scene, prototype, happenings, found }: Known): Wiring {
  const { screens, family } = found;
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
  const doingsAt = new Map<string, readonly Happening[]>();
  const wired: Wired[] = [];
  const moving = new Set<string>();
  screens.forEach((screen) => {
    prototype.from(screen).forEach(({ line, to }) => {
      moving.add(line);
      giveName(to);
    });
    const all = happenings(screen);
    all.forEach((doing) => {
      if (doing.isQuiet !== true)
        doingsAt.set(doing.at, [...(doingsAt.get(doing.at) ?? []), doing]);
    });
    all.forEach((doing) => {
      const isPlace = doing.isQuiet !== true && doing.at !== screen;
      if (isPlace && linkOf(doingsAt.get(doing.at) ?? []) !== undefined) return;
      giveName(doing.at, doing.label);
      doing.steps.forEach(({ does }) => {
        if ('film' in does && does.film.film !== undefined) giveName(does.film.film);
      });
      const [on, at] = [names.get(screen), names.get(doing.at)];
      if (on !== undefined && at !== undefined) wired.push({ screen: on, at, doing });
    });
  });

  /** The lines that are drawn on a screen, by what they lie in. One that leads on is none of the picture. */
  const linesIn = new Map<ThingId, ThingId[]>();
  scene.lines.values().forEach(({ line }) => {
    if (moving.has(line.id)) return;
    const home =
      around(scene.family, line).find(({ id }) => family.byId.has(id))?.id ??
      screens.find((screen) => prototype.inside(screen).includes(line.id));
    if (home !== undefined) linesIn.set(home, [...(linesIn.get(home) ?? []), line.id]);
  });
  return { names, doingsAt, wired, linesIn };
}
