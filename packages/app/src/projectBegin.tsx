/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { Button, Heading } from '@najimu/ui/preact';

import { useState } from '#jsx';

import type { FolderHandle } from './platform';
import { beginProject, canBegin, filesOfNew } from './projectFolder';
import type { ProjectViewWords } from './projectViewWords';

import s from './project.module.css';

type BeginProps = {
  folder: FolderHandle;
  words: ProjectViewWords;
  onDone: () => void;
  onFailed: (why: 'refused' | 'notWritten') => void;
};
/** A folder without a project: what would be put in, and the button that does it. */
export function Begin({ folder, words, onDone, onFailed }: BeginProps) {
  const [isBusy, setIsBusy] = useState(false);
  const begin = async (): Promise<void> => {
    setIsBusy(true);
    try {
      if (await beginProject(folder, folder.name)) onDone();
      else onFailed('refused');
    } catch {
      onFailed('notWritten');
    } finally {
      setIsBusy(false);
    }
  };
  return (
    <section className={s['begin']} aria-label={words.beginTitle}>
      <Heading level={2} className={s['title']}>
        {words.beginTitle}
      </Heading>
      <p>{words.beginText}</p>
      {canBegin(folder) ? (
        <Button emphasis="strong" busy={isBusy} onClick={() => void begin()}>
          {words.begin}
        </Button>
      ) : (
        <p>{words.onlyCopy}</p>
      )}
      <Heading level={3} className={s['title']}>
        {words.willWrite}
      </Heading>
      <ul className={s['files']}>
        {filesOfNew().map((path) => (
          <li key={path}>{path}</li>
        ))}
      </ul>
    </section>
  );
}
