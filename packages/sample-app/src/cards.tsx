/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** All that goes through a flow, as cards by how it stands. */
import { Badge, Card, Link } from '@najimu/ui/preact';
import { workflowOf, type Diagram } from 'meguri/preact';

import { approversIn } from './flow';
import { linkTo } from './route';
import { DONE, nameOf, RETURNED, stateOf, STUCK } from './state';
import type { Run } from './store';
import { OPEN, say } from './words';

type Lane = { readonly title: string; readonly runs: readonly Run[] };
/** Sent back, then who approves in the order of the flow, then done. */
function lanesOf(runs: readonly Run[], flow: Diagram): Lane[] {
  const states = runs.map(stateOf);
  const approvers = approversIn(workflowOf(flow)).map((who) =>
    say(`Waits for ${who}`, `${who}の承認待ち`),
  );
  const isShown = (title: string): boolean => states.includes(title);
  const [before, after] = [[RETURNED], [STUCK]].map((all) => all.filter(isShown));
  const known = [...(before ?? []), ...approvers, ...(after ?? []), DONE];
  // A flow of before may wait for somebody who is not in that of now
  return [...new Set([...known.slice(0, -1), ...states.filter((one) => one !== DONE), DONE])].map(
    (title) => ({ title, runs: runs.filter((_, i) => states[i] === title) }),
  );
}
/** On a card there is room for a few of them. */
const SHOWN = 3;
type CardsProps = {
  /** The id of the flow. */
  id: string;
  drawing: Diagram;
  /** Those of all flows. */
  runs: readonly Run[];
};
export function Cards({ id, drawing, runs }: CardsProps) {
  const lanes = lanesOf(
    runs.filter(({ flow }) => flow === id),
    drawing,
  );
  return (
    <div className="lanes">
      {lanes.map(({ title, runs: own }) => (
        <section key={title} className="lane" aria-label={title}>
          <div className="head">
            <h2>{title}</h2>
            <Badge>{own.length}</Badge>
          </div>
          {own.map((run) => {
            const name = nameOf(run);
            const more = run.said.filter(({ text, value }) => value !== '' && text !== name);
            return (
              <Card
                key={run.id}
                level={3}
                title={
                  <Link
                    href={linkTo({ part: 'flow', id, view: 'run', more: [run.id] })}
                    aria-label={`${OPEN}: ${name}`}
                  >
                    {name}
                  </Link>
                }
              >
                <dl>
                  {more.slice(0, SHOWN).map((one) => (
                    <div key={one.id}>
                      <dt>{one.title}</dt>
                      <dd>{one.text}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
            );
          })}
        </section>
      ))}
    </div>
  );
}
