/** What comes onto the page from outside: things and pictures that are pasted, and files that are let go on it. */
import type { Point } from '../canvas/geometry';
import { holdClipboard } from './clipboard';
import type { Commands } from './commands';
import { containerAt } from './containers';
import type { DragTools } from './drags';
import { holdFiles } from './dropping';
import { isTooLarge } from './films';
import { picturesOf } from './pictures';

type Bringing = {
  tools: DragTools;
  commands: Commands;
  pointOf: (at: { clientX: number; clientY: number }) => Point;
  /** None of the files is a picture or a video that can be shown. */
  noPicture: ((isTooLarge: boolean) => void) | undefined;
  whole: HTMLElement | null;
  signal: AbortSignal;
};

const isPage = ({ type }: Blob): boolean => type === 'text/html';

/** Gives what puts the pictures among files on the page. */
export function holdBringing(
  host: HTMLElement,
  { tools, commands, pointOf, noPicture, whole, signal }: Bringing,
): (files: readonly Blob[]) => void {
  const { editor } = tools;
  const addPictures = async (files: readonly Blob[], point?: Point): Promise<void> => {
    const [pages, others] = [files.filter(isPage), files.filter((file) => !isPage(file))];
    const things = await picturesOf(others, host.ownerDocument);
    // One after the other, so that each finds a place beside the one before
    const added = await pages.reduce<Promise<boolean>>(
      async (before, file) =>
        [await before, await commands.addHtml(await file.text(), { point })].some(Boolean),
      Promise.resolve(false),
    );
    if (added && things.length === 0) return;
    if (signal.aborted || editor.state().fixed) return;
    if (things.length === 0) noPicture?.(files.some(isTooLarge));
    else commands.stamp(things, point);
  };
  const onPictures = (files: readonly Blob[], point?: Point): void => {
    void addPictures(files, point);
  };
  holdClipboard(host, { editor, commands, onPictures, whole, signal });
  holdFiles(host, {
    over(at) {
      const isFree = at !== undefined && !editor.state().fixed;
      tools.guide({ home: isFree ? containerAt(editor.scene(), pointOf(at)) : undefined });
      return isFree;
    },
    drop(files, at) {
      host.focus({ preventScroll: true });
      onPictures(files, pointOf(at));
    },
    signal,
  });
  return onPictures;
}
