/**
 * Texts of a folder that were changed and are not in their files yet. They are here while the app is open, also when
 * something else is shown, and the window does not close without a question while there are some.
 */
import { allowed, changedElsewhere, writeHandle } from './disk';
import { inField, outOfField } from './fileText';
import type { FileHandle, FolderHandle } from './platform';

/** The file as it was read. */
export type Base = {
  readonly handle: FileHandle;
  readonly changed: number;
  readonly text: string;
};
type Draft = { readonly base: Base; readonly typed: string };
export type Drafts = ReadonlyMap<string, Draft>;

const NONE: Drafts = new Map();
const all = new Map<FolderHandle, Drafts>();
export const draftsOf = (folder: FolderHandle | undefined): Drafts =>
  (folder && all.get(folder)) ?? NONE;

const ask = (event: BeforeUnloadEvent): void => event.preventDefault();
export function putDrafts(folder: FolderHandle, drafts: Drafts): void {
  if (drafts.size === 0) all.delete(folder);
  else all.set(folder, drafts);
  if (all.size === 0) removeEventListener('beforeunload', ask);
  else addEventListener('beforeunload', ask);
}

/** What was typed, unless it is the text of the file again. */
export function withTyped(drafts: Drafts, path: string, typed: string, base: Base): Drafts {
  const next = new Map(drafts);
  // What the file had when the typing began: another program may have changed it since
  const from = drafts.get(path)?.base ?? base;
  if (inField(from.text) === typed) next.delete(path);
  else next.set(path, { base: from, typed });
  return next;
}
/** The file has this draft now. What was typed in the meantime stays. */
export function withSaved(drafts: Drafts, path: string, saved: Base): Drafts {
  const draft = drafts.get(path);
  return draft === undefined
    ? drafts
    : withTyped(new Map([...drafts].filter(([one]) => one !== path)), path, draft.typed, saved);
}

/** Writes it into its file. `changed` when another program did so before, unless that `isKnown`. Throws when it cannot. */
export async function saveDraft(
  { base, typed }: Draft,
  isKnown: boolean,
): Promise<Base | 'changed'> {
  const { handle, changed, text } = base;
  // Without it nobody can see whether the file was changed
  if (!(await allowed(handle))) throw new DOMException('not allowed', 'NotAllowedError');
  if (!isKnown && (await changedElsewhere({ handle, changed }))) return 'changed';
  const next = outOfField(text, typed);
  const place = await writeHandle(handle, next);
  return { handle, changed: place.changed, text: next };
}
