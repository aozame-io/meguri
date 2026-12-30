/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { useEffect, useState } from '#jsx';

import type { HistoryView, HistoryViewProps } from './historyView';

/** The earlier states of the drawing. What shows them is loaded when it is asked for: the start does without it. */
export function History(props: HistoryViewProps) {
  const [parts, setParts] = useState<{ View: typeof HistoryView } | undefined>(undefined);
  useEffect(() => {
    const load = async (): Promise<void> => {
      const loaded = await import('./historyView');
      setParts({ View: loaded.HistoryView });
    };
    // While it loads, what it covers loses the focus already
    const before = document.activeElement;
    void load();
    return () => {
      // What it covers can be used again a moment later
      setTimeout(() => {
        if (before instanceof HTMLElement) before.focus({ preventScroll: true });
      });
    };
  }, []);
  return parts === undefined ? null : <parts.View {...props} />;
}
