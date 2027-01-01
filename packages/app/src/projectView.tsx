/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { findingsOf, type Item } from '@meguri-dev/project';
import { Button, Heading, Notice, TabPanel, Tabs } from '@najimu/ui/preact';

import { useEffect, useId, useRef, useState } from '#jsx';

import type { FileHandle, FolderHandle } from './platform';
import { Begin } from './projectBegin';
import { openProject, type OpenProject } from './projectFolder';
import { Matrix } from './projectMatrix';
import { Progress } from './projectProgress';
import { Quality, ToMend } from './projectTables';
import { viewWordsIn } from './projectViewWords';
import type { Session } from './sessionState';
import type { Language } from './words';

import s from './project.module.css';

type View = 'progress' | 'mend' | 'links' | 'quality';
export type ProjectViewProps = {
  language: Language;
  /** What the button that opens it says. */
  title: string;
  folder: FolderHandle;
  session: Session;
};
/** The documents of the project in the folder, over the list of drawings: how far they are, and what is missing. */
export function ProjectView({ language, title, folder, session }: ProjectViewProps) {
  const words = viewWordsIn(language);
  const tabs = useId();
  const backRef = useRef<HTMLButtonElement>(null);
  const [opened, setOpened] = useState<OpenProject | undefined>(undefined);
  const [failed, setFailed] = useState<'notRead' | 'refused' | 'notWritten' | undefined>(undefined);
  const [view, setView] = useState<View>('progress');
  /** Counts up to have it read once more. */
  const [turn, setTurn] = useState(0);
  useEffect(() => backRef.current?.focus(), []);
  useEffect(() => {
    let isLate = false;
    const read = async (): Promise<void> => {
      try {
        const found = await openProject(folder);
        if (isLate) return;
        setOpened(found);
        setFailed(undefined);
      } catch {
        if (!isLate) setFailed('notRead');
      }
    };
    void read();
    // Another program, or an AI, may have changed the files
    const again = (): void => setTurn(turn + 1);
    addEventListener('focus', again);
    return () => {
      isLate = true;
      removeEventListener('focus', again);
    };
  }, [folder, turn]);
  const project = opened?.project;
  const openAt = ({ path, row }: Item): (() => void) | undefined => {
    const handle = opened?.handles.get(path);
    if (handle === undefined) return undefined;
    return () => {
      // What is said of a file that does not open would be behind this
      session.lay(undefined);
      session.launch(handle, row?.place);
    };
  };
  const fileOf = (path: string): FileHandle | undefined => {
    const handle = opened?.handles.get(path);
    return handle?.isCopy === true ? undefined : handle;
  };
  const onChanged = (): void => setTurn((times) => times + 1);
  return (
    <section className={s['project']} aria-label={title}>
      <header className={s['head']}>
        <Button ref={backRef} size="s" onClick={() => session.lay(undefined)}>
          {words.back}
        </Button>
        <Heading level={1} className={s['name']}>
          {project === undefined || project.name === '' ? folder.name : project.name}
        </Heading>
        {project === undefined ? null : <span className={s['hint']}>{project.day}</span>}
      </header>
      {failed === undefined ? null : (
        <Notice tone="danger" alert onClose={() => setFailed(undefined)}>
          {words[failed]}
        </Notice>
      )}
      <div className={s['body']}>
        {opened !== undefined && project === undefined ? (
          <Begin
            folder={folder}
            words={words}
            onDone={() => setTurn(turn + 1)}
            onFailed={setFailed}
          />
        ) : null}
        {project === undefined ? null : (
          <>
            <Tabs<View>
              id={tabs}
              label={words.views}
              selected={view}
              onSelect={setView}
              items={[
                { id: 'progress', title: words.progress },
                { id: 'mend', title: words.toMend(findingsOf(project).length) },
                { id: 'links', title: words.links },
                { id: 'quality', title: words.quality },
              ]}
            />
            <TabPanel tabs={tabs} selected={view}>
              <div className={s['view']}>
                {view === 'progress' ? (
                  <Progress
                    project={project}
                    words={words}
                    onOpen={openAt}
                    fileOf={fileOf}
                    onChanged={onChanged}
                  />
                ) : null}
                {view === 'mend' ? (
                  <ToMend project={project} words={words} onOpen={openAt} />
                ) : null}
                {view === 'links' ? (
                  <Matrix
                    project={project}
                    words={words}
                    onOpen={openAt}
                    fileOf={fileOf}
                    onChanged={onChanged}
                  />
                ) : null}
                {view === 'quality' ? <Quality project={project} words={words} /> : null}
              </div>
            </TabPanel>
          </>
        )}
      </div>
    </section>
  );
}
