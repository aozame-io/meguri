/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The flows: a list, and for each the drawing of its way. */
import { LayoutIcon, PlayIcon, PlusIcon } from '@najimu/icons/preact';
import { InlineEdit } from '@najimu/ui/preact';
import { formOf, workflowOf } from 'meguri/preact';
import { useMemo } from 'preact/hooks';

import { Filling } from './board';
import { changedBy, flowFrom, neededIn } from './flow';
import { FlowMaker } from './flowMaker';
import { begins, boardFor, fieldsOn } from './form';
import { Listing } from './listing';
import { newBoard, newTable } from './make';
import { More, type Removal } from './more';
import { NewMenu } from './newMenu';
import { Head, type PartProps } from './part';
import { linkTo } from './route';
import type { Board, Flow } from './useKept';
import { NAME, PLACE_NAMES, say } from './words';

type OneProps = PartProps & {
  id: string;
  flow: Flow;
  boards: readonly (readonly [id: string, board: Board])[];
};
function Maker({ id, flow, kept, tables, library, boards, go }: OneProps) {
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
      library={library}
      diagram={flow.drawing}
      onTable={() => newTable(kept, tables, boards[0]?.[1].name ?? flow.name, asked)}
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
  const alone = boardFor(neededIn(workflowOf(flow.drawing), tables), id);
  if (route.view === 'begin')
    return (
      <>
        <Head back={back} title={say(`Begin ${flow.name}`, `「${flow.name}」を始める`)} />
        <Filling {...known} board={{ name: flow.name, form: alone }} onDone={() => go(own)} />
      </>
    );
  const way = workflowOf(flow.drawing);
  // Without a board, there is no row that it could change
  const isAlone = formOf(alone).fields.length > 0 && changedBy(way, tables).length === 0;
  return (
    <>
      <Head
        back={linkTo({ part: 'flow' })}
        title={
          <InlineEdit
            label={NAME}
            value={flow.name}
            onSave={(name) => {
              if (name.trim() !== '') kept.changeFlow(id, { ...flow, name: name.trim() });
            }}
          />
        }
      >
        <More
          name={flow.name}
          items={[
            ...boards.map(([board, { name }]) => ({
              title: say(`Open the board “${name}”`, `このフローを使うボード「${name}」を開く`),
              icon: <LayoutIcon />,
              href: linkTo({ part: 'board', id: board }),
            })),
            ...(isAlone
              ? [
                  {
                    title: say('Begin it here', 'ここから始める'),
                    icon: <PlayIcon />,
                    onClick: () => go({ ...own, view: 'begin' }),
                  },
                ]
              : []),
            {
              title: say('Make a board for it', 'このフローのボードを作る'),
              icon: <PlusIcon />,
              onClick() {
                const asked = neededIn(way, tables);
                go({ part: 'board', id: newBoard(kept, flow.name, asked, id), view: 'edit' });
              },
            },
          ]}
          removal={removal}
        />
      </Head>
      <Maker {...props} />
    </>
  );
}

export function Flows(props: PartProps) {
  const { kept, route, go } = props;
  const { id: open = '' } = route;
  const flow = kept.flows[open];
  const boardsOf = (id: string) =>
    Object.entries(kept.boards).filter(([, board]) => begins(board, id));
  const removalOf = (id: string): Removal => ({
    says: say(
      'What was saved in the DB stays there. A button that begins it does nothing any more.',
      'DB に保存したデータは残ります。このフローを始めるボタンは、動かなくなります。',
    ),
    onRemove() {
      go({ part: 'flow' });
      kept.changeFlow(id);
    },
  });
  if (flow !== undefined)
    return (
      <One {...props} id={open} flow={flow} boards={boardsOf(open)} removal={removalOf(open)} />
    );
  return (
    <>
      <Head title={PLACE_NAMES.flow}>
        <NewMenu {...props} />
      </Head>
      <Listing
        label={PLACE_NAMES.flow}
        heads={[]}
        items={Object.entries(kept.flows).map(([id, { name }]) => ({
          id,
          name,
          href: linkTo({ part: 'flow', id }),
          says: [],
        }))}
        none={say('There is no flow yet.', 'まだフローがありません。')}
        renderMore={(id) => <More name={kept.flows[id]?.name ?? ''} removal={removalOf(id)} />}
      />
    </>
  );
}
