/** The drawing in a file that was opened, with what the app knows of it. */
import { isTold, readDiagram, withTold, type Diagram } from 'meguri/preact';

import type { OpenedFile, Place } from './disk';
import { isPdf } from './fileKind';
import { formOf, isMoreThanTable, isToldFile } from './format';
import type { State } from './sessionState';

/** A PDF is only looked at: what is open stays as it is below. */
export const lookedAt = ({ name, file }: OpenedFile) =>
  isPdf(name) ? ({ over: 'files', alone: file, failed: undefined } as const) : undefined;

/** `kept` reads the drawing as the app had it last. */
export async function openedIn(
  { file, name, place }: OpenedFile,
  kept: () => Promise<string | undefined>,
): Promise<{ diagram: Diagram; at: Place | undefined }> {
  const diagram = await readDiagram(file, { name });
  if (!isToldFile(name)) return { diagram, at: formOf(name) === undefined ? undefined : place };
  // Not all kinds of Mermaid can be written: such a file is only read
  if (!isTold(diagram)) return { diagram, at: undefined };
  try {
    const text = await kept();
    // The file says what there is, also after another program changed it. The app knows where it was and how it looked
    if (text !== undefined)
      return { diagram: withTold(await readDiagram(text), await file.text()), at: place };
  } catch {
    // What was kept is of no use: the file alone is enough
  }
  return { diagram, at: place };
}

type Facts = Pick<State, 'edited' | 'isMore' | 'unread' | 'inFile'>;
/** What the drawing itself says of the state. */
export const factsOf = (now: Diagram, saved: Diagram | undefined, place: unknown): Facts => ({
  edited: now !== saved,
  isMore: isMoreThanTable(now),
  unread: now.unread,
  inFile: place !== undefined,
});
export const isFact = (state: State, { edited, isMore, unread }: Facts): boolean =>
  state.edited === edited && state.isMore === isMore && state.unread === unread;
