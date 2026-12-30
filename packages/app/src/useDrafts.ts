import { useRef, useState } from '#jsx';

import {
  draftsOf,
  putDrafts,
  saveDraft,
  withSaved,
  withTyped,
  type Base,
  type Drafts,
} from './drafts';
import type { FolderHandle } from './platform';

export type Editing = {
  readonly drafts: Drafts;
  readonly type: (path: string, typed: string, base: Base) => void;
  /** `true` when it is in its file. */
  readonly save: (path: string, isKnown?: boolean) => Promise<boolean>;
  /** Saves one after the other, up to the first that cannot be saved. */
  readonly saveAll: () => Promise<boolean>;
  readonly dropAll: () => void;
  /** What went wrong with the last one that was saved. */
  readonly problem: { readonly path: string; readonly is: 'changed' | 'notSaved' } | undefined;
  readonly dismiss: () => void;
};

/** The changed texts of the folder. */
export function useDrafts(folder: FolderHandle | undefined, onSaved: () => Promise<void>): Editing {
  const [last, setLast] = useState({ of: folder, are: draftsOf(folder) });
  const drafts = last.of === folder ? last.are : draftsOf(folder);
  const [problem, setProblem] = useState<Editing['problem']>(undefined);
  const isBusyRef = useRef(false);
  const put = (next: Drafts): void => {
    if (folder === undefined) return;
    putDrafts(folder, next);
    setLast({ of: folder, are: next });
  };
  const save = async (path: string, isKnown = false): Promise<boolean> => {
    const draft = draftsOf(folder).get(path);
    if (draft === undefined) return true;
    // A second Ctrl+S waits for nothing
    if (isBusyRef.current) return false;
    isBusyRef.current = true;
    setProblem(undefined);
    try {
      const saved = await saveDraft(draft, isKnown);
      if (saved === 'changed') {
        setProblem({ path, is: 'changed' });
        return false;
      }
      // First what is shown is that of the file, so that the text does not jump back
      await onSaved();
      put(withSaved(draftsOf(folder), path, saved));
      return !draftsOf(folder).has(path);
    } catch {
      setProblem({ path, is: 'notSaved' });
      return false;
    } finally {
      isBusyRef.current = false;
    }
  };
  return {
    drafts,
    type: (path, typed, base) => put(withTyped(draftsOf(folder), path, typed, base)),
    save,
    saveAll: () =>
      [...draftsOf(folder).keys()].reduce(
        async (before, path) => (await before) && save(path),
        Promise.resolve(true),
      ),
    dropAll: () => put(new Map()),
    problem,
    dismiss: () => setProblem(undefined),
  };
}
