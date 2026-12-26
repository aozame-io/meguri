/** Modes in the editor: added, shown for the whole drawing or for a frame, and taken away. */
import { newId } from '../id';
import type { Diagram } from '../model';
import { eachStyle, NO_STYLES, type AnyStyle, type Styles } from '../style';
import type { Editor } from './editor';
import { patched } from './edits';

export function modeCommands(editor: Editor) {
  const put = (change: (styles: Styles) => Styles, group?: string): void => {
    editor.editAll(
      (diagram): Diagram => ({ ...diagram, styles: change(diagram.styles ?? NO_STYLES) }),
      group,
    );
  };
  return {
    /** Adds a mode, in which everything is as it is now, and shows the drawing in it. */
    addMode(name: string): void {
      const id = newId();
      put(({ mode, ...styles }) => {
        const next = { ...styles, modes: [...(styles.modes ?? []), { id, name }], mode: id };
        if (mode === undefined) return next;
        // What the other mode says is taken over
        return eachStyle(next, (those) => those.map((one) => alike(one, mode, id)));
      });
    },
    renameMode(id: string, name: string): void {
      put(
        ({ modes = [], ...styles }) => ({
          ...styles,
          modes: modes.map((one) => (one.id === id ? { ...one, name } : one)),
        }),
        `mode ${id} name`,
      );
    },
    /** What was in it is as it is without a mode. */
    removeMode(id: string): void {
      put(({ modes = [], mode, ...styles }) =>
        eachStyle(
          {
            ...styles,
            modes: modes.filter((one) => one.id !== id),
            mode: mode === id ? undefined : mode,
          },
          (those) => those.map((one) => alike(one, undefined, id)),
        ),
      );
    },
    /** Shows the drawing in a mode, or as it is without one. */
    showMode(mode: string | undefined): void {
      put((styles) => ({ ...styles, mode }));
    },
    /** Shows the chosen shapes, and all that lies in them, in a mode of their own. */
    giveMode(mode: string | undefined): void {
      editor.edit((page) =>
        patched(page, editor.selection(), (thing) =>
          thing.kind === 'shape' ? { ...thing, mode } : thing,
        ),
      );
    },
  };
}

/** The style being in one mode as it is in another; from none, it says nothing of it. */
function alike<T extends AnyStyle>(one: T, from: string | undefined, to: string): T {
  const { modes } = one;
  if (modes === undefined) return one;
  const { [to]: gone, ...rest } = modes;
  const own = from === undefined ? undefined : modes[from];
  if (gone === own) return one;
  const next = own === undefined ? rest : { ...rest, [to]: own };
  return { ...one, modes: Object.keys(next).length === 0 ? undefined : next };
}
