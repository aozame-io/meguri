/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** All that goes through a flow, as cards by how it stands. */
import { Badge, Button, Card } from '@najimu/ui/preact';
import { formOf, workflowOf, type Diagram } from 'meguri/preact';
import { useState } from 'preact/hooks';

import { Filling } from './board';
import { Opened } from './card';
import { approversIn, neededIn } from './flow';
import { boardFor } from './form';
import type { PartProps } from './part';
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
type CardsProps = Pick<PartProps, 'kept' | 'tables' | 'library'> & {
  /** The id of the flow. */
  id: string;
  drawing: Diagram;
};
export function Cards({ id, drawing, kept, ...known }: CardsProps) {
  const [open, setOpen] = useState<string>();
  /** It is begun here, without a board. */
  const [isBeginning, setIsBeginning] = useState(false);
  const runs = kept.runs.filter(({ flow }) => flow === id);
  const chosen = runs.find((run) => run.id === open);
  if (chosen !== undefined)
    return <Opened {...known} kept={kept} run={chosen} onClose={() => setOpen(undefined)} />;
  const alone = boardFor(neededIn(workflowOf(drawing), known.tables), id);
  const isEmpty = formOf(alone).fields.length < 2;
  const begin = isBeginning || isEmpty;
  return (
    <>
      {!isEmpty && (
        <div>
          <Button onClick={() => setIsBeginning(!isBeginning)}>
            {isBeginning ? say('Close', '閉じる') : say('Begin it here', 'ここから流す')}
          </Button>
        </div>
      )}
      {begin ? <Filling {...known} kept={kept} id="" board={{ name: '', form: alone }} /> : null}
      <div className="lanes">
        {lanesOf(runs, drawing).map(({ title, runs: own }) => (
          <section key={title} className="lane" aria-label={title}>
            <div className="row">
              <h3>{title}</h3>
              <Badge>{own.length}</Badge>
            </div>
            {own.map((run) => {
              const name = nameOf(run);
              const more = run.said.filter(({ text, value }) => value !== '' && text !== name);
              return (
                <Card key={run.id} title={name} level={4}>
                  <dl>
                    {more.slice(0, SHOWN).map((one) => (
                      <div key={one.id}>
                        <dt>{one.title}</dt>
                        <dd>{one.text}</dd>
                      </div>
                    ))}
                  </dl>
                  <Button aria-label={`${OPEN}: ${name}`} onClick={() => setOpen(run.id)}>
                    {OPEN}
                  </Button>
                </Card>
              );
            })}
          </section>
        ))}
      </div>
    </>
  );
}
