/** Guide lines under a pointer: pulled out of the rulers, moved, and put back into them to be rid of them. */
import type { Point } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { snapped } from '../canvas/snapping';
import { withGuide, type GuideAxis } from '../pageGuides';
import { SNAP, type DragTools } from './drags';
import type { Editor } from './editor';
import { hasRulers, standing } from './standing';

/** How wide a ruler is, in pixels. */
export const RULER = 20;

const isAxis = (name: string | undefined): name is GuideAxis => name === 'x' || name === 'y';

/** A press on a ruler, or on a guide line. */
export function rulingAt({ editor, guide }: DragTools, from: Pressed): Drag | undefined {
  const held =
    from.target instanceof Element ? from.target.closest<SVGElement>('[data-rules]') : null;
  const { rules: axis, which } = held?.dataset ?? {};
  if (!isAxis(axis)) return undefined;
  const page = editor.page();
  const place = { axis, which: which === undefined ? undefined : Number(which) };
  const { all } = standing(editor.scene(), []);
  let last = page;
  return {
    // It is put back into the ruler there
    isAtEdge: true,
    move(at) {
      const { view } = editor.state();
      const spot = at.at[axis] / view.scale + view[axis];
      const line = { x: spot, y: spot, width: 0, height: 0 };
      const onto = at.mod
        ? undefined
        : snapped(line, all, { reach: SNAP / view.scale, axes: [axis] });
      const to = onto?.[axis] === undefined ? Math.round(spot) : spot + onto[axis];
      const isAway = at.at[axis] < RULER;
      last =
        isAway && place.which === undefined
          ? page
          : withGuide(page, place, isAway ? undefined : to);
      guide(isAway ? {} : { ruled: { axis, to, at: at.at } });
      editor.draft(last);
    },
    end(_, hasMoved) {
      guide({});
      editor.draft(undefined);
      if (!hasMoved) return;
      editor.edit(() => last);
      // Without the last line they would be gone, had they come with it
      editor.set({ rulers: true });
    },
    cancel() {
      guide({});
      editor.draft(undefined);
    },
  };
}

export const rulerCommands = (editor: Editor, center: () => Point) => ({
  /** Whether the rulers are there, with the guide lines. */
  hasRulers: (): boolean => hasRulers(editor),
  showRulers(rulers: boolean): void {
    editor.set({ rulers });
  },
  /** Puts a guide line in the middle of what is in sight. */
  addGuide(axis: GuideAxis): void {
    const to = Math.round(center()[axis]);
    editor.edit((page) => withGuide(page, { axis }, to));
    editor.set({ rulers: true });
  },
});
