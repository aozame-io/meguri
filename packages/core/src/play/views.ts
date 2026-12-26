/** What there is to see and to do on a page while it is tried. A press on a component makes another page of it. */
import { sceneOf, type Scene } from '../draw/scene';
import type { Measure } from '../draw/text';
import type { Page } from '../model';
import type { Styles } from '../style';
import { doingsOf, type Doing } from './doings';
import { prototypeOf, type Prototype } from './moves';
import { scrollingOn } from './scrolling';
import { isMet } from './values';

export type View = {
  readonly scene: Scene;
  readonly prototype: Prototype;
  /** All that can be done on a screen. */
  readonly doings: (screen: string) => readonly Doing[];
  /** The ids of what a press or the pointer makes another variant. */
  readonly living: readonly string[];
};

export function createViews(measure: Measure, scenario: string | undefined) {
  const scenes = new WeakMap<Page, Scene>();
  const drawn = (shown: Page, before?: Scene): Scene => {
    const made = scenes.get(shown) ?? sceneOf(shown, { measure, live: true }, before);
    scenes.set(shown, made);
    return made;
  };
  return {
    drawn,
    viewOf(
      { page, styles, living }: { page: Page; styles: Styles; living: readonly string[] },
      before?: Scene,
    ): View {
      const scene = drawn(page, before);
      const doing = page.things.flatMap((thing) =>
        thing.kind === 'shape' && (thing.deeds !== undefined || thing.film !== undefined)
          ? [thing.id]
          : [],
      );
      const prototype = prototypeOf(scene, scenario, [...living, ...scrollingOn(page), ...doing]);
      const known = new Map<string, readonly Doing[]>();
      const doings = (screen: string): readonly Doing[] => {
        const found =
          known.get(screen) ?? doingsOf(scene, prototype, screen, (check) => isMet(styles, check));
        known.set(screen, found);
        return found;
      };
      return { scene, prototype, doings, living };
    },
  };
}
