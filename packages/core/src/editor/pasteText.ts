/** A copied text that comes to the page: things of a drawing, texts for the cells of a table, HTML, a diagram in words, or only words. */
import type { Point } from '../canvas/geometry';
import type { Thing } from '../model';
import { cellTextsOf, tableWith, withoutEdges } from './cellTexts';
import { fromClipboard } from './copies';
import { pastedText } from './newShapes';

type PasteTextOptions = {
  /** Puts the texts into the chosen cells. `false` when there are none. */
  fillCells: (lines: string) => boolean;
  /** Puts a picture of HTML there. `false` when the text is something else. */
  pasteHtml: (text: string, point: Point | undefined) => Promise<boolean>;
  toldIn: (text: string) => readonly Thing[] | undefined;
  newText: () => Parameters<typeof pastedText>[0];
  /** Puts things at the point, or else where there is room for them. `isTold`: a whole diagram. */
  bring: (things: readonly Thing[], point: Point | undefined, isTold: boolean) => void;
};

/** Puts a copied text on the page: at the point, or else in sight. */
export const pasteText =
  ({ fillCells, pasteHtml, toldIn, newText, bring }: PasteTextOptions) =>
  async (text: string, point?: Point): Promise<void> => {
    const things = await fromClipboard(text);
    if (things !== undefined) {
      bring(things, point, false);
      return;
    }
    const lines = withoutEdges(text);
    if (lines.trim() === '' || fillCells(lines) || (await pasteHtml(text, point))) return;
    const told = toldIn(text);
    const fresh = told ?? tableWith(cellTextsOf(lines)) ?? [pastedText(newText(), lines.trim())];
    bring(fresh, point, told !== undefined);
  };
