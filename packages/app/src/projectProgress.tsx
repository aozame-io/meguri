/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { isSettled, scheduleOf, type Item, type Kind, type Project } from '@meguri-dev/project';
import { Heading, Meter, Stat, Table } from '@najimu/ui/preact';
import { drawSvg, readDiagram } from 'meguri/preact';

import { useEffect, useState } from '#jsx';

import type { ProjectViewWords } from './projectViewWords';

import s from './project.module.css';

const percent = (part: number): string => `${String(Math.round(part * 100))}%`;

export type PartProps = {
  project: Project;
  words: ProjectViewWords;
};
const openOf = (items: readonly Item[]): string =>
  String(items.filter((item) => !isSettled(item)).length);

/** The tasks on the days that are planned for them, drawn as the Gantt charts of the editor are. */
function Schedule({ project, words }: PartProps) {
  const [picture, setPicture] = useState<string | undefined>(undefined);
  const chart = scheduleOf(project);
  useEffect(() => {
    if (chart === undefined) return undefined;
    let isLate = false;
    const draw = async (): Promise<void> => {
      const diagram = await readDiagram(chart, { name: 'plan.mmd' });
      if (!isLate) setPicture(drawSvg(diagram, { fonts: false }));
    };
    void draw();
    return () => {
      isLate = true;
    };
  }, [chart]);
  return (
    <section aria-label={words.schedule}>
      <Heading level={2} className={s['title']}>
        {words.schedule}
      </Heading>
      {chart === undefined ? <p className={s['hint']}>{words.noDays}</p> : null}
      {picture === undefined ? null : (
        <div
          className={s['chart']}
          role="img"
          aria-label={words.schedule}
          // Put in the page and not in an <img>, which cannot use the letters of the page.
          // oxlint-disable-next-line react/no-danger -- made by drawSvg, which escapes all that comes from the file
          dangerouslySetInnerHTML={{ __html: picture }}
        />
      )}
    </section>
  );
}

/** How far each step is, and what is on which days. */
export function Progress({ project, words }: PartProps) {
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
      <Schedule project={project} words={words} />
    </>
  );
}
