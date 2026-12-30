/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
/** What lies over the drawing. What shows it is loaded when it is asked for: the start does without it. */
import { useEffect, useState } from '#jsx';

import type { FilesView, FilesViewProps } from './filesView';
import type { HistoryView, HistoryViewProps } from './historyView';
import type { ProjectView, ProjectViewProps } from './projectView';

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
const loadProject = async (): Promise<{ View: typeof ProjectView }> => {
  const { ProjectView: View } = await import('./projectView');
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
/** The documents of a project in the folder, and how far it is. */
export function Project(props: ProjectViewProps) {
  const parts = useOver(loadProject);
  return parts === undefined ? null : <parts.View {...props} />;
}
