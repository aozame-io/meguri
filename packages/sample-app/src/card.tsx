/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** One run with all that was filled in, how far it is, and what can be done with it. */
import { Badge, Button, Card, DataList, Muted, Notice } from '@najimu/ui/preact';
import { DiagramView } from 'meguri/preact';
import { useMemo, useState } from 'preact/hooks';

import { Filling } from './board';
import { drawn, neededIn, progressOf, saysOf, waitsFor } from './flow';
import { begins, boardFor } from './form';
import { More } from './more';
import { Head, type PartProps } from './part';
import { moved, stuckAt } from './run';
import { nameOf, stateOf, toneOf } from './state';
import type { Run } from './store';
import { isFor, peopleOf } from './user';
import { say } from './words';

const PROGRESS = say('How far it is', '進み具合');

type Props = Pick<PartProps, 'user' | 'kept' | 'tables' | 'library'> & {
  run: Run;
  /** Where the way back leads, and what goes there. */
  back: string;
  onClose: () => void;
};
export function Opened({ run, user, kept, tables, library, back, onClose }: Props) {
  const [isBusy, setIsBusy] = useState(false);
  const [isWriting, setIsWriting] = useState(false);
  const way = useMemo(() => {
    const steps = run.way.steps.map((step) => ({
      ...step,
      text: saysOf(step.kind, step.data, tables) ?? step.text,
    }));
    return drawn({ steps, lines: run.way.lines });
  }, [run.way, tables]);
  const from = kept.boards[run.board];
  // It may have begun without one, or that may be gone or begin other flows now
  const board =
    from !== undefined && begins(from, run.flow)
      ? from
      : { name: nameOf(run), form: boardFor(neededIn(run.way, tables), run.flow) };
  const who = waitsFor(run);
  const isMine = who !== undefined && isFor(kept.organization, user, who);
  const names = peopleOf(kept.organization, who ?? '').map((one) => one.name);
  const { by, approvedBy = [] } = run;
  const stuck = stuckAt(run, { tables, library });
  const goOn = async (change: Partial<Run>): Promise<void> => {
    setIsBusy(true);
    const next = moved({ ...run, ...change }, { tables, library });
    await kept.putRun(next.run, next.fresh);
    setIsBusy(false);
  };
  const name = nameOf(run);
  if (isWriting)
    return (
      <>
        <Head title={name}>
          <Button onClick={() => setIsWriting(false)}>{say('Cancel', 'キャンセル')}</Button>
        </Head>
        <Filling
          id={run.board}
          board={board}
          run={run}
          user={user}
          kept={kept}
          tables={tables}
          library={library}
          onDone={() => setIsWriting(false)}
        />
      </>
    );
  return (
    <>
      <Head back={back} title={name}>
        {isMine || stuck !== undefined ? (
          <Button
            busy={isBusy}
            onClick={() => void goOn({ approvals: 0, approvedBy: [], isReturned: true })}
          >
            {say('Send back', '差し戻す')}
          </Button>
        ) : null}
        {isMine ? (
          <Button
            tone="primary"
            busy={isBusy}
            onClick={() =>
              void goOn({
                approvals: run.approvals + 1,
                approvedBy: [...approvedBy, ...(user === undefined ? [] : [user.name])],
              })
            }
          >
            {say(`Approve as ${who}`, `${who}として承認する`)}
          </Button>
        ) : null}
        {run.isReturned ? (
          <Button tone="primary" onClick={() => setIsWriting(true)}>
            {say('Change', '直す')}
          </Button>
        ) : null}
        <More
          name={name}
          removal={{
            says: say('What was saved in the DB stays there.', 'DB に保存したデータは残ります。'),
            onRemove() {
              onClose();
              void kept.removeRun(run.id);
            },
          }}
        />
      </Head>
      {who !== undefined && !isMine && (
        <Muted>
          {say(
            `It can be approved by: ${names.join(', ')}. Change the user on top of the page to do it here.`,
            `承認できる人：${names.join('、')}。右上でこの人に切り替えると、ここで承認できます。`,
          )}
        </Muted>
      )}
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
      <div className="run">
        <Card
          level={2}
          title={say('What was filled in', '入力した内容')}
          actions={
            <span role="status">
              <Badge tone={toneOf(run)}>{stateOf(run)}</Badge>
            </span>
          }
        >
          <DataList
            items={[
              ...run.said.map(({ title, text }) => ({ name: title, value: text })),
              ...(by === undefined ? [] : [{ name: say('Begun by', '送信した人'), value: by }]),
              ...(approvedBy.length === 0
                ? []
                : [
                    {
                      name: say('Approved by', '承認した人'),
                      value: approvedBy.join(say(', ', '、')),
                    },
                  ]),
            ]}
          />
        </Card>
        <Card level={2} title={PROGRESS}>
          <DiagramView label={PROGRESS} diagram={way} states={progressOf(run).states} />
        </Card>
      </div>
    </>
  );
}
