/** Shows the drawing that the app hands in. */
import type { Diagram, Stage } from '@meguri-dev/core';

/** `follows` says that it is the one that is shown, changed by somebody else: the reader stays where they are. */
export function show({ editor, commands }: Stage, next: Diagram, follows = false): void {
  if (follows && !editor.state().fixed) {
    editor.follow(next);
    return;
  }
  editor.open(next);
  if (!follows) commands.fit();
}
