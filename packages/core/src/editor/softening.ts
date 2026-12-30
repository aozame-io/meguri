/** Whether new things begin in soft colors, and the switch between those and black and white. */
import type { Page, Thing } from '../model';
import { colorsOf, inPlain, inSoft, isPalette } from '../soft';
import type { Editor } from './editor';

/** What can be put on the page: a new shape by its name, or copies of things. */
export type Stamp = string | readonly Thing[];

type Colors = ReturnType<typeof colorsOf>;
/** Asked again with every step of a drag: once for each state of a page is enough. */
const known = new WeakMap<readonly Thing[], { readonly colors: Colors }>();
function colorsOn({ things }: Page): Colors {
  const was = known.get(things);
  if (was !== undefined) return was.colors;
  const colors = colorsOf(things);
  known.set(things, { colors });
  return colors;
}
/**
 * Whether new things have soft colors: the page says it, or else the other pages, and for an empty drawing the app.
 * `undefined` where the switch would change nothing: on slides, which have the colors of their theme, where all colors
 * were chosen, and in an empty `.drawio` file.
 */
function isSoftHere(editor: Editor): boolean | undefined {
  const { pages, format } = editor.diagram();
  if (editor.page().slide !== undefined) return undefined;
  const said = [editor.page(), ...pages].map(colorsOn);
  const clear = said.find((colors) => colors === 'soft' || colors === 'plain');
  if (clear !== undefined) return clear === 'soft';
  return said.includes('own') || format === 'drawio' ? undefined : editor.state().soft;
}
export const asHere = (editor: Editor, things: readonly Thing[]): readonly Thing[] =>
  isSoftHere(editor) === true && !isPalette(things) ? inSoft(things) : things;

export const softCommands = (editor: Editor) => ({
  /** Whether new things have soft colors; `undefined` where there is no choice. */
  isSoft: (): boolean | undefined => isSoftHere(editor),
  /** What the editor makes, in the colors that new things have here. */
  colored: <T extends Stamp>(made: T): T | readonly Thing[] =>
    typeof made === 'string' ? made : asHere(editor, made),
  /** Gives all that nobody chose a color for soft ones, or makes the soft ones black and white again. */
  setSoft(soft: boolean): void {
    editor.set({ soft });
    editor.editAll((diagram) => {
      const pages = diagram.pages.map((page) => {
        if (page.slide !== undefined) return page;
        return { ...page, things: soft ? inSoft(page.things) : page.things.map(inPlain) };
      });
      return { ...diagram, pages };
    });
  },
});
