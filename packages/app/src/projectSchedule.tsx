/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { scheduleOf, type Item, type Project, type Task } from '@meguri-dev/project';
import { Button, Heading, Notice } from '@najimu/ui/preact';
import { drawSvg, readDiagram } from 'meguri/preact';

import { useEffect, useRef, useState } from '#jsx';

import type { FileHandle } from './platform';
import { TaskBar } from './projectBar';
import { barsOf, type Chart } from './projectChart';
import { moveTask, type Days } from './projectDays';
import { tried, type NotWritten } from './projectTable';
import type { ProjectViewWords } from './projectViewWords';

import s from './project.module.css';

export type ScheduleProps = {
  project: Project;
  words: ProjectViewWords;
  onOpen: (item: Item) => (() => void) | undefined;
  /** The file of a table. Nothing where the browser cannot write into it. */
  fileOf: (path: string) => FileHandle | undefined;
  /** The files say something else now. Ends when they were read again. */
  onChanged: () => void;
};
/** What was done last. `before` are the days to go back to. */
type Done = { readonly id: string; readonly before: Days; readonly after: Days };

/** The tasks on the days that are planned for them, drawn as the Gantt charts of the editor are. Their bars can be moved. */
export function Schedule({ project, words, onOpen, fileOf, onChanged }: ScheduleProps) {
  const [chart, setChart] = useState<Chart | undefined>(undefined);
  const [done, setDone] = useState<Done | undefined>(undefined);
  const [failed, setFailed] = useState<NotWritten | undefined>(undefined);
  /** One at a time: the next one is told from what the file says after this. */
  const busyRef = useRef(false);
  const text = scheduleOf(project);
  useEffect(() => {
    if (text === undefined) return undefined;
    let isLate = false;
    const draw = async (): Promise<void> => {
      const diagram = await readDiagram(text, { name: 'plan.mmd' });
      const picture = drawSvg(diagram, { fonts: false });
      if (!isLate) setChart({ picture, bars: barsOf(diagram, picture, project.tasks) });
    };
    void draw();
    return () => {
      isLate = true;
    };
  }, [text, project]);
  const move = async (task: Task, after: Days, isBack = false): Promise<boolean> => {
    const handle = fileOf(task.item.path);
    const { from, to } = task;
    if (handle === undefined || from === undefined || to === undefined || busyRef.current)
      return false;
    busyRef.current = true;
    const problem = await tried(() => moveTask(handle, task, after));
    busyRef.current = false;
    setFailed(problem);
    setDone(
      problem === undefined && !isBack
        ? { id: task.item.id, before: { from, to }, after }
        : undefined,
    );
    if (problem === undefined || problem === 'changed') onChanged();
    return problem === undefined;
  };
  const moved = project.tasks.find(({ item }) => item.id === done?.id);
  const canMove = project.tasks.some(({ item }) => fileOf(item.path) !== undefined);
  return (
    <section aria-label={words.schedule}>
      <Heading level={2} className={s['title']}>
        {words.schedule}
      </Heading>
      {text === undefined ? <p className={s['hint']}>{words.noDays}</p> : null}
      {text !== undefined && canMove ? <p className={s['hint']}>{words.howToMove}</p> : null}
      {chart === undefined || text === undefined ? null : (
        <div className={s['chart']}>
          <div className={s['paper']}>
            <div
              role="img"
              aria-label={words.schedule}
              // Put in the page and not in an <img>, which cannot use the letters of the page.
              // oxlint-disable-next-line react/no-danger -- made by drawSvg, which escapes all that comes from the file
              dangerouslySetInnerHTML={{ __html: chart.picture }}
            />
            {chart.bars.map((bar) => {
              const { task } = bar;
              return (
                <TaskBar
                  key={task.item.id}
                  bar={bar}
                  isFixed={fileOf(task.item.path) === undefined}
                  onOpen={onOpen(task.item)}
                  onMove={(days) => move(task, days)}
                />
              );
            })}
          </div>
        </div>
      )}
      {/* Below, so that the bars stay where they are under the pointer */}
      <div className={s['said']}>
        {failed === undefined ? null : (
          <Notice tone="danger" alert onClose={() => setFailed(undefined)}>
            {words.notMoved[failed]}
          </Notice>
        )}
        {done === undefined ? null : (
          <Notice onClose={() => setDone(undefined)}>
            {words.moved(done.id, `${done.after.from} – ${done.after.to}`)}{' '}
            <Button
              size="s"
              onClick={() => {
                // The file may not have been read again since
                if (moved !== undefined) void move({ ...moved, ...done.after }, done.before, true);
              }}
            >
              {words.takeBack}
            </Button>
          </Notice>
        )}
      </div>
    </section>
  );
}
