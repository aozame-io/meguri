/** Whether there is as little room as on a phone, where the layout has its menu at the lower end. */
import { useEffect, useState } from 'preact/hooks';

const PHONE = '(max-width: 760px)';
export function useNarrow(): boolean {
  const [isNarrow, setIsNarrow] = useState(() => matchMedia(PHONE).matches);
  useEffect(() => {
    const query = matchMedia(PHONE);
    const look = (): void => setIsNarrow(query.matches);
    query.addEventListener('change', look);
    return () => query.removeEventListener('change', look);
  }, []);
  return isNarrow;
}
