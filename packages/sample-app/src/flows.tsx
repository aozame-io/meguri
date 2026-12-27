/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The flows: a list, and for each what goes through it and the drawing of its way. */
import { LayoutIcon, PencilIcon, PlayIcon, PlusIcon } from '@najimu/icons/preact';
import { Button, InlineEdit, Muted } from '@najimu/ui/preact';
import { formOf, workflowOf } from 'meguri/preact';
import { useMemo } from 'preact/hooks';

import { Filling } from './board';
import { Opened } from './card';
import { Cards } from './cards';
import { flowFrom, neededIn, waitsFor } from './flow';
import { FlowMaker } from './flowMaker';
import { begins, boardFor, fieldsOn } from './form';
import { Listing } from './listing';
import { newBoard, newFlow, newTable } from './make';
import { More, type Removal } from './more';
import { Head, Views, type PartProps } from './part';
import { linkTo } from './route';
import type { Run } from './store';
import type { Board, Flow } from './useKept';
import { EDIT, NAME, NEW, PLACE_NAMES, say } from './words';

const CARDS = 'cards';
const VIEWS = [
  { id: CARDS, title: say('Progress', '進み具合') },
  { id: 'edit', title: EDIT },
] as const;

type OneProps = PartProps & { id: string; flow: Flow; boards: readonly Board[] };
function Maker({ id, flow, kept, tables, boards, go }: OneProps) {
  const { boards: all } = kept;
  const asked = useMemo(
    () =>
      Object.values(all)
        .filter((board) => begins(board, id))
        .flatMap(fieldsOn),
    [all, id],
  );
  return (
    <FlowMaker
      name={flow.name}
      asked={asked}
      tables={tables}
      organization={kept.organization}
      diagram={flow.drawing}
      onTable={() => newTable(kept, tables, boards[0]?.name ?? flow.name, asked)}
      go={go}
      onChange={(drawing = flowFrom()) => kept.changeFlow(id, { ...flow, drawing })}
    />
  );
}

function One({ removal, ...props }: OneProps & { removal: Removal }) {
  const { id, flow, boards, user, kept, tables, library, route, go } = props;
  const own = { part: 'flow', id } as const;
  const back = linkTo(own);
  const known = { user, kept, tables, library };
  const run = kept.runs.find((one) => one.id === route.more?.[0]);
  // It can be opened from a board too
  const board = route.more?.[1];
  const from = board === undefined ? own : ({ part: 'board', id: board } as const);
  if (route.view === 'run' && run !== undefined)
    return <Opened {...known} run={run} back={linkTo(from)} onClose={() => go(from)} />;
  const alone = boardFor(neededIn(workflowOf(flow.drawing), tables), id);
  if (route.view === 'begin')
    return (
      <>
        <Head back={back} title={say(`Begin ${flow.name}`, `「${flow.name}」を始める`)} />
        <Filling {...known} id="" board={{ name: flow.name, form: alone }} onDone={() => go(own)} />
      </>
    );
  const isEdited = route.view === 'edit';
  return (
    <>
      <Head
        back={linkTo({ part: 'flow' })}
        title={
          isEdited ? (
            <InlineEdit
              label={NAME}
              value={flow.name}
              onSave={(name) => {
                if (name.trim() !== '') kept.changeFlow(id, { ...flow, name: name.trim() });
              }}
            />
          ) : (
            flow.name
          )
        }
      >
        {!isEdited && formOf(alone).fields.length > 0 && (
          <Button tone="primary" onClick={() => go({ ...own, view: 'begin' })}>
            <PlayIcon />
            {say('Begin it here', 'ここから始める')}
          </Button>
        )}
        <More
          name={flow.name}
          items={[
            {
              title: say('Make a board for it', 'このフローのボードを作る'),
              icon: <LayoutIcon />,
              onClick() {
                const asked = neededIn(workflowOf(flow.drawing), tables);
                go({ part: 'board', id: newBoard(kept, flow.name, asked, id), view: 'edit' });
              },
            },
          ]}
          removal={removal}
        />
      </Head>
      {boards.length > 0 && (
        <Muted>
          {say(
            `Boards that begin it: ${boards.map(({ name }) => name).join(', ')}`,
            `このフローを使うボード：${boards.map(({ name }) => name).join('、')}`,
          )}
        </Muted>
      )}
      <Views
        label={flow.name}
        views={VIEWS}
        view={isEdited ? 'edit' : CARDS}
        onView={(next) => go(next === CARDS ? own : { ...own, view: next })}
      >
        {isEdited ? (
          <Maker {...props} />
        ) : (
          <Cards id={id} drawing={flow.drawing} runs={kept.runs} />
        )}
      </Views>
    </>
  );
}

const linkOf = (id: string, view?: string): string => linkTo({ part: 'flow', id, view });

export function Flows(props: PartProps) {
  const { kept, route, go } = props;
  const { id: open = '' } = route;
  const flow = kept.flows[open];
  const boardsOf = (id: string): Board[] =>
    Object.values(kept.boards).filter((board) => begins(board, id));
  const runsOf = (id: string): Run[] => kept.runs.filter((run) => run.flow === id);
  const removalOf = (id: string): Removal => ({
    says: say(
      'Its cards go too. What was saved in the DB stays there.',
      'このフローのカードも消えます。DB に保存したデータは残ります。',
    ),
    onRemove() {
      go({ part: 'flow' });
      kept.changeFlow(id);
      runsOf(id).forEach((run) => void kept.removeRun(run.id));
    },
  });
  if (flow !== undefined)
    return (
      <One {...props} id={open} flow={flow} boards={boardsOf(open)} removal={removalOf(open)} />
    );
  return (
    <>
      <Head title={PLACE_NAMES.flow}>
        <Button
          tone="primary"
          onClick={() => go({ part: 'flow', id: newFlow(kept), view: 'edit' })}
        >
          <PlusIcon />
          {NEW}
        </Button>
      </Head>
      <Listing
        label={PLACE_NAMES.flow}
        heads={[say('Boards that begin it', '使っているボード'), say('Waiting', '承認待ち')]}
        items={Object.entries(kept.flows).map(([id, { name }]) => ({
          id,
          name,
          href: linkOf(id),
          says: [
            boardsOf(id)
              .map((board) => board.name)
              .join(say(', ', '、')) || '—',
            String(runsOf(id).filter((run) => waitsFor(run) !== undefined).length),
          ],
        }))}
        none={say('There is no flow yet.', 'まだフローがありません。')}
        renderMore={(id) => (
          <More
            name={kept.flows[id]?.name ?? ''}
            items={[{ title: EDIT, icon: <PencilIcon />, href: linkOf(id, 'edit') }]}
            removal={removalOf(id)}
          />
        )}
      />
    </>
  );
}
