/** HTML on the page: a picture of it, which can be drawn again from other HTML. */
import { NO_THING } from '../brands';
import type { Point } from '../canvas/geometry';
import type { Only } from '../database/only';
import { htmlIn, isHtml, isOfHtml, type HtmlSource } from '../draw/htmlKept';
import type { HtmlLeftOut, HtmlPicture } from '../draw/htmlPicture';
import { newShape } from '../file/fresh';
import type { Shape, Thing } from '../model';
import type { Editor } from './editor';

export type HtmlOptions = {
  /** What alone can be put on the page. */
  only?: (() => Only | undefined) | undefined;
  /** HTML came to the page as a picture: what of it is not in that. */
  onHtml?: ((left: readonly HtmlLeftOut[]) => void) | undefined;
  /** Puts things on the page: at the point, or else where there is room for them. */
  bring: (things: readonly Thing[], point: Point | undefined) => void;
};

export function htmlCommands(editor: Editor, { only, onHtml, bring }: HtmlOptions) {
  const isClosed = (): boolean => editor.state().fixed || only?.() !== undefined;
  const drawn = async (html: string, width?: number): Promise<HtmlPicture | undefined> => {
    // Without a browser, HTML is a text as any other
    if (isClosed() || typeof document === 'undefined') return undefined;
    // Loaded with the first one: most drawings never have any
    const { htmlPicture } = await import('../draw/htmlPicture');
    return htmlPicture(html, { width });
  };
  const chosen = (): Shape | undefined => {
    const [thing, second] = editor.chosen();
    return thing?.kind === 'shape' && second === undefined && isOfHtml(thing.image)
      ? thing
      : undefined;
  };
  /** Puts a picture of the HTML on the page. `false` when there is nothing to be seen in it. */
  const addHtml = async (
    html: string,
    { width, point }: { width?: number | undefined; point?: Point | undefined } = {},
  ): Promise<boolean> => {
    const picture = await drawn(html, width);
    // Drawing takes a moment, in which the page may have been closed for changes
    if (picture === undefined || isClosed()) return false;
    const box = { x: 0, y: 0, ...picture.size };
    bring([{ ...newShape('image', NO_THING, box), image: picture.image }], point);
    onHtml?.(picture.left);
    return true;
  };
  return {
    addHtml,
    /** The same for a text that is HTML from its beginning to its end. */
    pasteHtml: async (text: string, point?: Point): Promise<boolean> =>
      isHtml(text) && (await addHtml(text, { point })),
    /** Whether the chosen shape is a picture of HTML that can be changed. */
    hasHtml: (): boolean => !editor.state().fixed && chosen() !== undefined,
    /** The HTML that the chosen shape is a picture of. */
    html: (): Promise<HtmlSource | undefined> => htmlIn(chosen()?.image ?? ''),
    /** Draws the chosen picture again, from other HTML. It stays as much larger or smaller as it was. */
    async redrawHtml(html: string, width?: number): Promise<boolean> {
      const shape = chosen();
      const [before, picture] = await Promise.all([htmlIn(shape?.image ?? ''), drawn(html, width)]);
      if (shape === undefined || before === undefined || picture === undefined) return false;
      const by = shape.box.width / before.size.width;
      const size = { width: picture.size.width * by, height: picture.size.height * by };
      const next = (thing: Thing): Thing => {
        if (thing.id !== shape.id || thing.kind !== 'shape') return thing;
        const { crop: _, ...rest } = thing;
        return { ...rest, image: picture.image, box: { ...thing.box, ...size } };
      };
      const now = editor.page().things.find(({ id }) => id === shape.id);
      if (now?.kind !== 'shape' || now.image !== shape.image || isClosed()) return false;
      editor.edit((page) => ({ ...page, things: page.things.map(next) }));
      onHtml?.(picture.left);
      return true;
    },
  };
}
