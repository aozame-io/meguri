/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
/** What lies over the drawing. What shows it is loaded when it is asked for: the start does without it. */
import { useEffect, useState } from '#jsx';

import type { FilesView, FilesViewProps } from './filesView';
import type { HistoryView, HistoryViewProps } from './historyView';

function useOver<T>(load: () => Promise<T>): T | undefined {
  const [parts, setParts] = useState<{ loaded: T } | undefined>(undefined);
  useEffect(() => {
    const start = async (): Promise<void> => {
      const loaded = await load();
      setParts({ loaded });
    };
    // While it loads, what it covers loses the focus already
    const before = document.activeElement;
    void start();
    return () => {
      // What it covers can be used again a moment later
      setTimeout(() => {
        if (before instanceof HTMLElement) before.focus({ preventScroll: true });
      });
    };
    // oxlint-disable-next-line react/exhaustive-deps -- it is loaded once
  }, []);
  return parts?.loaded;
}

const loadHistory = async (): Promise<{ View: typeof HistoryView }> => {
  const { HistoryView: View } = await import('./historyView');
  return { View };
};
const loadFiles = async (): Promise<{ View: typeof FilesView }> => {
  const { FilesView: View } = await import('./filesView');
  return { View };
};

/** The earlier states of the drawing. */
export function History(props: HistoryViewProps) {
  const parts = useOver(loadHistory);
  return parts === undefined ? null : <parts.View {...props} />;
}
/** All files of a folder, or one file by itself. */
export function Files(props: FilesViewProps) {
  const parts = useOver(loadFiles);
  return parts === undefined ? null : <parts.View {...props} />;
}
