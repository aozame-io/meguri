/** Modes in the editor: added, shown for the whole drawing or for a frame, and taken away. */
import { ModeId } from '../brands';
import { freshId } from '../id';
import type { Diagram } from '../model';
import { eachStyle, NO_STYLES, type AnyStyle, type Styles } from '../style';
import type { Editor } from './editor';
import { patched } from './edits';

export function modeCommands(editor: Editor) {
  const put = (change: (styles: Styles) => Styles, group?: string): void => {
    editor.editAll((diagram): Diagram => {
      const { styles = NO_STYLES } = diagram;
      const next = change(styles);
      return next === styles ? diagram : { ...diagram, styles: next };
    }, group);
  };
  return {
    /** Adds a mode, in which everything is as it is now, and shows the drawing in it. */
    addMode(name: string): void {
      const id = freshId(ModeId);
      put(({ mode, ...styles }) => {
        const next = { ...styles, modes: [...(styles.modes ?? []), { id, name }], mode: id };
        if (mode === undefined) return next;
        // What the other mode says is taken over
        return eachStyle(next, (those) => those.map((one) => alike(one, mode, id)));
      });
    },
    renameMode(id: ModeId, name: string): void {
      put(
        (styles) => ({
          ...styles,
          modes: styles.modes?.map((one) => (one.id === id ? { ...one, name } : one)),
        }),
        `mode ${id} name`,
      );
    },
    /** What was in it is as it is without a mode. */
    removeMode(id: ModeId): void {
      put((styles) => {
        const { modes = [], mode } = styles;
        const left = modes.filter((one) => one.id !== id);
        if (left.length === modes.length) return styles;
        const next = {
          ...styles,
          modes: left.length === 0 ? undefined : left,
          mode: mode === id ? undefined : mode,
        };
        return eachStyle(next, (those) => those.map((one) => alike(one, undefined, id)));
      });
    },
    /** Shows the drawing in a mode, or as it is without one. */
    showMode(mode: ModeId | undefined): void {
      put((styles) =>
        mode === undefined || styles.modes?.some(({ id }) => id === mode) === true
          ? { ...styles, mode }
          : styles,
      );
    },
    /** Shows the chosen shapes, and all that lies in them, in a mode of their own. */
    giveMode(mode: ModeId | undefined): void {
      editor.edit((page) =>
        patched(page, editor.selection(), (thing) =>
          thing.kind === 'shape' ? { ...thing, mode } : thing,
        ),
      );
    },
  };
}

/** The style being in one mode as it is in another; from none, it says nothing of it. */
function alike<T extends AnyStyle>(one: T, from: ModeId | undefined, to: ModeId): T {
  const { modes } = one;
  if (modes === undefined) return one;
  const { [to]: gone, ...rest } = modes;
  const own = from === undefined ? undefined : modes[from];
  if (gone === own) return one;
  const next = own === undefined ? rest : { ...rest, [to]: own };
  return { ...one, modes: Object.keys(next).length === 0 ? undefined : next };
}
