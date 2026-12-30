/** What there is to see and to do on a page while it is tried. A press on a component makes another page of it. */
import type { ThingId } from '../brands';
import { sceneOf, type Scene } from '../draw/scene';
import type { Measure } from '../draw/text';
import type { Page } from '../model';
import type { Styles } from '../style';
import { doingsOf, type Doing } from './doings';
import { prototypeOf, type Prototype } from './moves';
import { scrollingOn } from './scrolling';
import { isMet } from './values';

export type View = {
  /** Everything where it is by now, and where it is drawn. */
  readonly scene: Scene;
  readonly still: Scene;
  readonly prototype: Prototype;
  /** All that can be done on a screen. */
  readonly doings: (screen: ThingId) => readonly Doing[];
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
      { page, styles, living }: { page: Page; styles: Styles; living: readonly ThingId[] },
      before?: Scene,
    ): View {
      const scene = drawn(page, before);
      const doing = page.things.flatMap((thing) =>
        (thing.kind === 'shape' && (thing.deeds ?? thing.film ?? thing.motion) !== undefined) ||
        (thing.kind === 'line' && thing.motion !== undefined)
          ? [thing.id]
          : [],
      );
      const prototype = prototypeOf(scene, scenario, [...living, ...scrollingOn(page), ...doing]);
      const known = new Map<string, readonly Doing[]>();
      const doings = (screen: ThingId): readonly Doing[] => {
        const found =
          known.get(screen) ?? doingsOf(scene, prototype, screen, (check) => isMet(styles, check));
        known.set(screen, found);
        return found;
      };
      return { scene, still: scene, prototype, doings, living };
    },
    /** The same with the shapes where they have moved to. What there is to do goes by how it is drawn. */
    movedTo(view: View, page: Page, before = view.scene): View {
      const scene = page === view.still.page ? view.still : drawn(page, before);
      return scene === view.scene ? view : { ...view, scene };
    },
  };
}
