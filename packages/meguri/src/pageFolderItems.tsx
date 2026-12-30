/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';

import { MenuItem, MenuSeparator } from '#najimu-ui';

import type { DiagramWords } from './words';

type FolderItemsProps = { stage: Stage; words: DiagramWords; onName: () => void };

/** What the menu of the page does with the folders, and with the order of all pages. */
export function FolderItems({ stage: { editor, commands }, words, onName }: FolderItemsProps) {
  const { folder } = editor.drawn();
  const all = commands.pageFolders();
  const begin = (): void => {
    const numbers = Array.from({ length: all.length + 1 }, (_, i) => words.folderName(i + 1));
    commands.putInFolder(numbers.find((one) => !all.includes(one)));
    onName();
  };
  return (
    <>
      <MenuSeparator />
      <MenuItem title={words.newFolder} onClick={begin} />
      {all.map((name) =>
        name === folder ? null : (
          <MenuItem
            key={name}
            title={words.toFolder(name)}
            onClick={() => commands.putInFolder(name)}
          />
        ),
      )}
      {folder === undefined ? null : (
        <>
          <MenuItem
            title={words.outOfFolder(folder)}
            onClick={() => commands.putInFolder(undefined)}
          />
          <MenuItem title={words.renameFolder} onClick={onName} />
          <MenuItem
            title={words.dissolveFolder}
            onClick={() => commands.renameFolder(folder, undefined)}
          />
        </>
      )}
      {editor.diagram().pages.length < 3 ? null : (
        <>
          <MenuSeparator />
          <MenuItem title={words.sortPages} onClick={() => commands.sortPages()} />
        </>
      )}
    </>
  );
}
