/** Copying and pasting from the menu of the drawing. The keys do it by events of the browser. */
import type { ItemsProps } from './drawingMenu';

export const clipping = ({
  stage: { commands },
  asked,
  onFailed,
}: Pick<ItemsProps, 'stage' | 'asked' | 'onFailed'>) => ({
  /** Copies what is chosen, and only does `then` once that is safe. */
  copy: async (then?: () => void): Promise<void> => {
    const text = commands.copied();
    if (text === undefined) return;
    try {
      await navigator.clipboard.writeText(text);
      then?.();
    } catch {
      // Not on a page with https, or somebody said no
      onFailed('noClipboard');
    }
  },
  paste: async (): Promise<void> => {
    let text = '';
    try {
      text = await navigator.clipboard.readText();
    } catch {
      onFailed('noClipboard');
      return;
    }
    try {
      await commands.paste(text, asked?.at);
    } catch {
      // It began like a drawing and was none: nothing is pasted
    }
  },
});
