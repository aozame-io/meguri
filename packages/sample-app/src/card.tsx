/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** One run with all that was filled in, how far it is, and what can be done with it. */
import { Badge, Button, Notice } from '@najimu/ui/preact';
import { DiagramView } from 'meguri/preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';

import { Filling } from './board';
import { drawn, neededIn, progressOf, saysOf, waitsFor } from './flow';
import { boardFor } from './form';
import { Removing } from './listing';
import type { PartProps } from './part';
import { moved, stuckAt } from './run';
import { DONE, nameOf, stateOf } from './state';
import type { Run } from './store';
import { BACK, say } from './words';

function State({ run }: { run: Run }) {
  const says = stateOf(run);
  const tone = says === DONE ? 'success' : waitsFor(run) === undefined ? 'danger' : 'warning';
  return <Badge tone={tone}>{says}</Badge>;
}

type Props = Pick<PartProps, 'kept' | 'tables' | 'library'> & { run: Run; onClose: () => void };
export function Opened({ run, kept, tables, library, onClose }: Props) {
  const [isBusy, setIsBusy] = useState(false);
  const [isWriting, setIsWriting] = useState(false);
  const way = useMemo(() => {
    const steps = run.way.steps.map((step) => ({
      ...step,
      text: saysOf(step.kind, step.data, tables) ?? step.text,
    }));
    return drawn({ steps, lines: run.way.lines });
  }, [run.way, tables]);
  const ref = useRef<HTMLDivElement>(null);
  // It was opened from further down a list
  useEffect(() => ref.current?.scrollIntoView({ block: 'nearest' }), []);
  // It may have begun without one, or that may be gone
  const board = kept.boards[run.board] ?? {
    name: nameOf(run),
    form: boardFor(neededIn(run.way, tables), run.flow),
  };
  const who = waitsFor(run);
  const stuck = stuckAt(run, { tables, library });
  const goOn = async (change: Partial<Run>): Promise<void> => {
    setIsBusy(true);
    const next = moved({ ...run, ...change }, { tables, library });
    await kept.putRun(next.run, next.fresh);
    setIsBusy(false);
  };
  if (isWriting)
    return (
      <>
        <div>
          <Button onClick={() => setIsWriting(false)}>{BACK}</Button>
        </div>
        <Filling
          id={run.board}
          board={board}
          run={run}
          kept={kept}
          tables={tables}
          library={library}
          onDone={() => setIsWriting(false)}
        />
      </>
    );
  return (
    <>
      <div ref={ref} className="row">
        <h2>{nameOf(run)}</h2>
        <span role="status">
          <State run={run} />
        </span>
      </div>
      <dl className="said">
        {run.said.map(({ id, title, text }) => (
          <div key={id}>
            <dt>{title}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      {stuck !== undefined && (
        <Notice
          tone="warning"
          actions={
            <Button busy={isBusy} onClick={() => void goOn({})}>
              {say('Try again', 'もう一度保存する')}
            </Button>
          }
        >
          {stuck}
        </Notice>
      )}
      <div className="row">
        {who !== undefined && (
          <Button
            tone="primary"
            busy={isBusy}
            onClick={() => void goOn({ approvals: run.approvals + 1 })}
          >
            {say(`Approve as ${who}`, `${who}として承認する`)}
          </Button>
        )}
        {(who !== undefined || stuck !== undefined) && (
          <Button busy={isBusy} onClick={() => void goOn({ approvals: 0, isReturned: true })}>
            {say('Send back', '差し戻す')}
          </Button>
        )}
        {run.isReturned ? (
          <Button onClick={() => setIsWriting(true)}>{say('Change', '直す')}</Button>
        ) : null}
        <Removing
          name={nameOf(run)}
          says={say('What was saved in the DB stays there.', 'DB に保存したデータは残ります。')}
          onRemove={() => void kept.removeRun(run.id)}
        />
        <Button onClick={onClose}>{BACK}</Button>
      </div>
      <DiagramView
        label={say('How far it is', '進み具合')}
        diagram={way}
        states={progressOf(run).states}
      />
    </>
  );
}
