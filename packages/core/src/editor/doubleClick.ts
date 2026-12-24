/** A double click: into the real screen of a shape, into its text or its points, or a new text where nothing is. */
import type { Point } from '../canvas/geometry';
import type { Commands } from './commands';
import type { Editor } from './editor';
import { meant } from './picking';
import type { ScreenLayer } from './screens';

type DoubleClick = {
  editor: Editor;
  commands: Commands;
  screens: ScreenLayer | undefined;
  /** What the last press was on. */
  pressed: string | undefined;
  at: Point;
};

export function doubleClicked({ editor, commands, screens, pressed, at }: DoubleClick): void {
  if (pressed !== undefined && screens?.enter(pressed) === true) return;
  if (editor.state().fixed) return;
  const id = pressed === undefined ? undefined : meant(editor.scene(), pressed, editor.selection());
  const { knot } = commands.shaped() ?? {};
  if (knot !== undefined) commands.turnKnot(knot);
  else if (id !== undefined && commands.shapedBy() === 'points') commands.shape();
  else if (id !== undefined) commands.type(id);
  else if (pressed === undefined) {
    commands.add('text', at);
    const [added] = editor.selection();
    if (added !== undefined) commands.type(added);
  }
}
