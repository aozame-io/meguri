/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { EllipsisIcon } from '@najimu/icons/preact';
import { Button, Heading, Menu, MenuItem } from '@najimu/ui/preact';

import { Card } from './card';
import type { SeenFile } from './folder';
import type { Session } from './sessionState';
import type { Folders } from './useFolder';
import type { Words } from './words';

import s from './drawingList.module.css';

type FolderPartProps = {
  of: Folders;
  /** Those of its files that are shown: the ones that were looked for. */
  files: readonly SeenFile[] | undefined;
  words: Words;
  session: Session;
};
/** The drawings of a folder on the computer, below those of the app. */
export function FolderPart({ of, files, words, session }: FolderPartProps) {
  const { folder } = of;
  /** The browser refuses a folder of the system, or one that is gone. */
  const trying = async (work: () => Promise<void>): Promise<void> => {
    try {
      await work();
    } catch {
      session.say('noFolder');
    }
  };
  if (folder === undefined) {
    return (
      <div className={s['note']}>
        <p>{words.aboutFolder}</p>
        <Button size="s" onClick={() => void trying(of.open)}>
          {words.openFolder}
        </Button>
      </div>
    );
  }
  const { name, isLocked, known } = folder;
  return (
    <section className={s['folder']} aria-label={name}>
      <div className={s['head']}>
        <Heading level={2}>{name}</Heading>
        {isLocked ? (
          <Button emphasis="strong" onClick={() => void trying(of.unlock)}>
            {words.unlockFolder}
          </Button>
        ) : (
          <Button onClick={() => session.lay('files')}>{words.allFiles}</Button>
        )}
        {isLocked ? null : <Button onClick={() => session.lay('project')}>{words.project}</Button>}
        <Menu label={words.more(name)} icon={<EllipsisIcon />} align="end">
          <MenuItem title={words.otherFolder} onClick={() => void trying(of.open)} />
          <MenuItem title={words.closeFolder} onClick={() => of.close()} />
        </Menu>
      </div>
      {files === undefined || isLocked ? null : (
        <ul className={s['cards']} aria-label={name}>
          {files.map(({ path, handle, picture }) => {
            const entry = known.get(path);
            const way = path.slice(0, -handle.name.length - 1);
            const about = [way, ...(entry?.unsaved === true ? [words.edited] : [])];
            return (
              <Card
                key={path}
                name={handle.name}
                picture={entry?.unsaved === true ? (entry.picture ?? picture) : picture}
                onOpen={() => {
                  if (entry === undefined) session.launch(handle);
                  else session.resume(entry.id);
                }}
              >
                {about.filter((one) => one !== '').join(' · ')}
              </Card>
            );
          })}
        </ul>
      )}
      {isLocked || files === undefined ? (
        <p className={s['hint']} role="status">
          {isLocked ? words.lockedFolder : words.lookingFolder}
        </p>
      ) : folder.files?.length === 0 ? (
        <p className={s['hint']}>{words.emptyFolder}</p>
      ) : null}
    </section>
  );
}
