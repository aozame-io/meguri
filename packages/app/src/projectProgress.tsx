/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { isSettled, type Item, type Kind, type Project } from '@meguri-dev/project';
import { Meter, Stat, Table } from '@najimu/ui/preact';

import { Schedule, type ScheduleProps } from './projectSchedule';
import type { ProjectViewWords } from './projectViewWords';

import s from './project.module.css';

const percent = (part: number): string => `${String(Math.round(part * 100))}%`;

export type PartProps = {
  project: Project;
  words: ProjectViewWords;
};
const openOf = (items: readonly Item[]): string =>
  String(items.filter((item) => !isSettled(item)).length);

/** How far each step is, and what is on which days. */
export function Progress(props: ScheduleProps) {
  const { project, words } = props;
  const { traces, phases, done, planned, reviews, issues } = project;
  const covered = (...kinds: readonly Kind[]): string =>
    `${String(traces.filter(({ found }) => kinds.some((kind) => found[kind] !== undefined)).length)} / ${String(traces.length)}`;
  return (
    <>
      <div className={s['stats']}>
        <Stat label={words.done} value={percent(done)} hint={words.planned(percent(planned))} />
        <Stat label={words.designed} value={covered('BD')} />
        <Stat label={words.tested} value={covered('ST', 'AT')} />
        <Stat label={words.openReviews} value={openOf(reviews)} />
        <Stat label={words.openIssues} value={openOf(issues)} />
      </div>
      <Table label={words.progress} compact>
        <thead>
          <tr>
            <th scope="col">{words.phase}</th>
            <th scope="col">{words.days}</th>
            <th scope="col">{words.progress}</th>
            <th scope="col">{words.points}</th>
            <th scope="col">{words.openReviews}</th>
          </tr>
        </thead>
        <tbody>
          {phases.map((phase) => (
            <tr key={phase.name}>
              <th scope="row" className={s['number']}>
                {phase.name}
              </th>
              <td className={s['number']}>
                {phase.from === undefined ? '' : `${phase.from} – ${phase.to ?? ''}`}
              </td>
              <td className={s['meter']}>
                <Meter
                  label={phase.name}
                  value={phase.done}
                  max={1}
                  text={`${percent(phase.done)}（${words.planned(percent(phase.planned))}）`}
                  tone={phase.done + 0.005 < phase.planned ? 'warning' : 'neutral'}
                />
              </td>
              <td>
                {phase.points === 0 ? '' : `${String(phase.ticked)} / ${String(phase.points)}`}
              </td>
              <td>{phase.openFindings === 0 ? '' : phase.openFindings}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <Schedule {...props} />
    </>
  );
}
