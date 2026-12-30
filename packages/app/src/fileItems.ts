import type { Session } from './sessionState';
import type { Words } from './words';

/** More items for the File menu of the editor. */
export const fileItems = (
  session: Session,
  words: Words,
): { title: string; onClick: () => void }[] => {
  const { current, inFile } = session.state();
  return [
    { title: words.create, onClick: () => session.create() },
    ...(inFile ? [{ title: words.saveAs, onClick: () => void session.saveAs() }] : []),
    ...(current === undefined
      ? []
      : [{ title: words.history, onClick: () => session.lay('history') }]),
  ];
};
