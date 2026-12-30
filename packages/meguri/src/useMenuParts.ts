/** Opens the menu of the drawing where it was asked for, and says which of its items are there. */
import type { MenuAsked } from '@meguri-dev/core';

import { useEffect, useRef, useState } from '#jsx';

type Parts = { which: 'main' | 'rest' | 'all'; onMore: () => void };

export function useMenuParts(
  hostRef: { current: HTMLElement | null },
  asked: MenuAsked | undefined,
): Parts {
  /** The last time that it was closed, or that the others were asked for. */
  const [done, setDone] = useState<MenuAsked | undefined>(undefined);
  const [rest, setRest] = useState<MenuAsked | undefined>(undefined);
  /** From the press on the last item until the menu is open again with the others: that it closes in between means nothing. */
  const goesOnRef = useRef(false);
  const which = rest !== undefined && rest === asked ? 'rest' : asked === done ? 'all' : 'main';
  useEffect(() => {
    // Only now the menu has what fits to what was pressed, and its size with that
    if (asked === undefined || which === 'all') return;
    const { clientX, clientY } = asked;
    hostRef.current?.parentElement?.dispatchEvent(
      new MouseEvent('contextmenu', { clientX, clientY, button: 2, cancelable: true }),
    );
    goesOnRef.current = false;
  }, [asked, which, hostRef]);
  useEffect(() => {
    const place = hostRef.current?.parentElement;
    const toggled = ({ target }: Event): void => {
      if (!(target instanceof HTMLElement) || target.parentElement !== place) return;
      // It may be open again by now
      if (!target.matches('[popover]') || target.matches(':popover-open')) return;
      if (goesOnRef.current) return;
      setDone(asked);
      setRest(undefined);
    };
    // It does not come up
    place?.addEventListener('toggle', toggled, true);
    return () => place?.removeEventListener('toggle', toggled, true);
  }, [asked, hostRef]);
  const onMore = (): void => {
    goesOnRef.current = true;
    setRest(asked);
  };
  return { which, onMore };
}
