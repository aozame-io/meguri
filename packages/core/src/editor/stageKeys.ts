/** The keys on the drawing, and those with Ctrl on the panels around it. A field and a real screen keep theirs. */
import { pressKey, takeTool, type KeyOptions } from './keys';
import { isBeside, isForDrawing, isLetterFree } from './panelKeys';
import { watchPassing } from './passing';
import type { ScreenLayer } from './screens';

type StageKeys = Omit<KeyOptions, 'save' | 'isPassing'> & {
  /** Asked for each key: whether the page saves can change. */
  save: () => (() => void) | undefined;
  screens: ScreenLayer | undefined;
  isOwn: (target: EventTarget | null) => boolean;
  whole: HTMLElement | null;
  signal: AbortSignal;
};

export function holdKeys(
  host: HTMLElement,
  { save, screens, isOwn, whole, signal, ...options }: StageKeys,
): void {
  const { editor } = options;
  const isPassing = watchPassing(host, signal);
  // Without it no key would ever come here
  if (!host.hasAttribute('tabindex')) host.tabIndex = 0;
  /** Escape ends the use of a screen, and Enter on a shape that shows one begins it. */
  const onScreen = ({ key, target }: KeyboardEvent, isPlain: boolean): boolean => {
    if (screens === undefined) return false;
    if (screens.holds(target)) {
      if (key === 'Escape') host.focus({ preventScroll: true });
      return key === 'Escape';
    }
    if (isOwn(target)) return false;
    const [only, second] = editor.selection();
    return key === 'Enter' && isPlain && only !== undefined && second === undefined
      ? screens.enter(only)
      : false;
  };
  (whole ?? host).addEventListener(
    'keydown',
    (event) => {
      const isHere = event.target instanceof Node && host.contains(event.target);
      const isShortcut = event.ctrlKey || event.metaKey;
      if (isHere && onScreen(event, !isShortcut)) {
        event.preventDefault();
        return;
      }
      if (isOwn(event.target)) return;
      // A part of the panels had a use for it, such as Delete on a key of a motion
      if (!isHere && event.defaultPrevented) return;
      if (!isHere && !isBeside(host, whole, event.target)) return;
      if (!isHere && !isShortcut) {
        const all = { ...options, save: save() };
        const isTaken =
          (isLetterFree(event) && takeTool(all, event)) ||
          (isForDrawing(event) && pressKey(all, event));
        if (!isTaken) return;
        // Escape gives the tool back
        host.focus({ preventScroll: true });
        event.preventDefault();
        return;
      }
      // After a press only Tab asks where the focus is: the other keys work on what was pressed
      if (event.key === 'Tab') delete host.dataset['pointer'];
      if (pressKey({ ...options, isPassing, save: save() }, event)) event.preventDefault();
    },
    { signal },
  );
}
