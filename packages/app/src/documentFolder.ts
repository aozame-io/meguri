import type { DiagramEditorProps } from 'meguri/preact';

import type { Session } from './sessionState';
import type { Shelf } from './shelf';
import type { Folders } from './useFolder';

const load = () => import('./documentFiles');
/** The open folder as the editor needs it for the documents of a drawing. Nothing for a copy: there is no way to write into it. */
export function documentFolderOf(
  { folder }: Folders,
  session: Session,
  shelf: Shelf | undefined,
): DiagramEditorProps['documentFolder'] {
  if (shelf === undefined || folder?.handle.getFileHandle === undefined) return undefined;
  const { handle } = folder;
  return {
    async look() {
      const { markdownIn } = await load();
      return markdownIn(handle, await shelf.list(), session.state().current);
    },
    async allow() {
      const { mayWrite } = await load();
      return mayWrite(handle);
    },
    async read(way) {
      const { fileAt } = await load();
      return fileAt(handle, way);
    },
    async write(files) {
      const { writeFiles } = await load();
      await writeFiles(handle, files);
    },
  };
}
