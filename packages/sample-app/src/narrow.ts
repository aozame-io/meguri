/** What the window is like: how much room there is, and what it is used with. */
import { useEffect, useState } from 'preact/hooks';

function useMedia(text: string): boolean {
  const [fits, setFits] = useState(() => matchMedia(text).matches);
  useEffect(() => {
    const query = matchMedia(text);
    const look = (): void => setFits(query.matches);
    query.addEventListener('change', look);
    return () => query.removeEventListener('change', look);
  }, [text]);
  return fits;
}
/** Whether there is as little room as on a phone. */
export const useNarrow = (): boolean => useMedia('(max-width: 760px)');
/** Whether a mouse is used, as on a computer, however small the window is. */
export const useMouse = (): boolean => useMedia('(hover: hover) and (pointer: fine)');
