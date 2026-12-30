/** Reading a drawing: how far things are from each other, how large they are, and how they look in CSS. */
import { NO_THING } from '../brands';
import { gapsBetween, type Gap } from '../canvas/gaps';
import type { Box } from '../canvas/geometry';
import type { Pressed } from '../canvas/gestures';
import { motionRules } from '../draw/motionRules';
import { boundsOfAll } from '../draw/scene';
import type { Shape } from '../model';
import { blendCommands } from './blending';
import { cssIn } from './cssIn';
import type { Editor } from './editor';
import { filmCommands } from './films';
import { handCommands } from './handing';
import { outlineTextCommands } from './outlining';
import type { Guides } from './overlay';
import { meant, thingAt } from './picking';
import { repeatCommands } from './repeating';
import { sectionCommands } from './sections';
import { sourceCommands } from './sourcing';
import { motionCommands } from './timing';

export type Read = {
  /** What it takes up on the sheet; of one shape that is turned, as it is without the turn. */
  readonly box: Box;
  /** The only shape that is chosen. */
  readonly shape: Shape | undefined;
  /** The place in what the shape lies in, when that is another shape. */
  readonly inside: Box | undefined;
  /** For one thing. */
  readonly css: string | undefined;
  /** From the first to the second, when two things are chosen. */
  readonly gaps: readonly Gap[] | undefined;
};

export const readCommands = (editor: Editor) => ({
  ...handCommands(editor),
  ...sectionCommands(editor),
  ...filmCommands(editor),
  ...repeatCommands(editor),
  ...motionCommands(editor),
  ...blendCommands(editor),
  ...sourceCommands(editor),
  ...outlineTextCommands(editor),
  /** What can be read of the chosen things. */
  read(): Read | undefined {
    const scene = editor.scene();
    const ids = editor.selection();
    const [first, second, third] = ids;
    if (first === undefined) return undefined;
    const placed = second === undefined ? scene.placed.get(first) : undefined;
    const box = placed?.box ?? boundsOfAll(scene, ids);
    if (box === undefined) return undefined;
    const css =
      second === undefined
        ? cssIn(scene, first, { styles: editor.diagram().styles, way: editor.state().colorWay })
        : undefined;
    const still = editor.drawn().things.find(({ id }) => id === first);
    const motion = still?.kind === 'shape' && css !== undefined ? motionRules(still) : '';
    const [one, other] = [boundsOfAll(scene, [first]), boundsOfAll(scene, [second ?? NO_THING])];
    const isInside = scene.family.byId.get(placed?.shape.parent ?? '')?.kind === 'shape';
    return {
      box,
      shape: placed?.shape,
      inside: isInside && placed?.shape.placed === undefined ? placed?.shape.box : undefined,
      css: motion === '' ? css : `${css ?? ''}\n${motion}`,
      gaps: one && other && third === undefined ? gapsBetween(one, other) : undefined,
    };
  },
});

type Ruler = {
  /** With Alt over another thing, the way there is shown. */
  hover: (at: Pressed) => void;
  /** Takes it away, as a press does. */
  clear: () => void;
};
type RulerOptions = {
  editor: Editor;
  guides: () => Guides;
  guide: (guides: Guides) => void;
  signal: AbortSignal;
};

export function createRuler(
  host: HTMLElement,
  { editor, guides, guide, signal }: RulerOptions,
): Ruler {
  let last: Pressed | undefined;
  const clear = (): void => {
    if (guides().gaps !== undefined) guide({});
  };
  const show = (at: Pressed): void => {
    const id = at.alt && editor.state().tool === 'select' ? thingAt(at.target) : undefined;
    const scene = editor.scene();
    const chosen = editor.selection();
    // What is locked can be measured too
    const other = id === undefined ? undefined : (meant(scene, id, chosen) ?? id);
    const isOther = other !== undefined && !chosen.includes(other);
    const [from, to] = [chosen, isOther ? [other] : []].map((ids) => boundsOfAll(scene, ids));
    if (from === undefined || to === undefined) clear();
    else guide({ gaps: { to, all: gapsBetween(from, to) } });
  };
  const page = host.ownerDocument;
  const turn = (event: KeyboardEvent): void => {
    if (event.key !== 'Alt' || last === undefined) return;
    const isDown = event.type === 'keydown';
    // Else the key would go on to the menu of the browser
    if (guides().gaps !== undefined) event.preventDefault();
    if (isDown !== last.alt) show((last = { ...last, alt: isDown }));
  };
  const forget = (): void => {
    last = undefined;
    clear();
  };
  page.addEventListener('keydown', turn, { signal });
  page.addEventListener('keyup', turn, { signal });
  host.addEventListener('pointerleave', forget, { signal });
  page.defaultView?.addEventListener('blur', forget, { signal });
  return {
    hover(at) {
      last = at.touch ? undefined : at;
      if (last !== undefined) show(last);
    },
    clear: forget,
  };
}
