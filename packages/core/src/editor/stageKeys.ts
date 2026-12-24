/** The keys on the drawing, and those with Ctrl on the panels around it. A field and a real screen keep theirs. */
import { pressKey, type KeyOptions } from './keys';
import { isBeside } from './panelKeys';
import type { ScreenLayer } from './screens';

type StageKeys = Omit<KeyOptions, 'save'> & {
  /** Asked for each key: whether the page saves can change. */
  save: () => (() => void) | undefined;
  screens: ScreenLayer | undefined;
  isOwn: (target: EventTarget | null) => boolean;
  whole: HTMLElement | null;
  signal: AbortSignal;
};

export function holdKeys(
  host: HTMLElement,
  { editor, commands, pen, cancel, save, search, screens, isOwn, whole, signal }: StageKeys,
): void {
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
      if (!isHere && !(isShortcut && isBeside(host, whole, event.target))) return;
      // With Alt the pointer goes on measuring
      if (event.key !== 'Alt') delete host.dataset['pointer'];
      if (pressKey({ editor, commands, pen, cancel, save: save(), search }, event))
        event.preventDefault();
    },
    { signal },
  );
}
