/** Choosing another thing of the drawing by a press on it, for something that the panel asks for. */
import type { ThingId } from '../brands';
import type { Drag } from '../canvas/gestures';
import type { Editor } from './editor';

type Done = (id: ThingId) => void;
const waiting = new WeakMap<Editor, Done>();

export const sourceCommands = (editor: Editor) => ({
  /** Whether the next press says which one is meant. */
  isPicking: (): boolean => editor.state().tool === 'source',
  /** Waits for a press on a thing. What is chosen stays so. */
  pickThing(done: Done): void {
    waiting.set(editor, done);
    editor.set({ tool: 'source' });
  },
  endPicking(): void {
    if (editor.state().tool === 'source') editor.set({ tool: 'select' });
  },
});
/** A press while that waits. Beside all things it ends. */
export const sourceAt = (editor: Editor, id: ThingId | undefined): Drag => ({
  move() {
    // It is the one where the press began
  },
  end() {
    editor.set({ tool: 'select' });
    if (id !== undefined) waiting.get(editor)?.(id);
  },
  cancel() {
    // It still waits
  },
});
