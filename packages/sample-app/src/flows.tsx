/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The flows: a list, and for each what goes through it and the drawing of its way. */
import { Button, FormField } from '@najimu/ui/preact';
import { workflowOf } from 'meguri/preact';
import { useMemo, useState } from 'preact/hooks';

import { Cards } from './cards';
import { flowFrom, neededIn, waitsFor } from './flow';
import { FlowMaker } from './flowMaker';
import { begins, fieldsOn } from './form';
import { Listing, Making, Removing } from './listing';
import { newBoard, newFlow, newTable } from './make';
import { NameField } from './named';
import { Heading, Views, type PartProps } from './part';
import type { Run } from './store';
import type { Board, Flow } from './useKept';
import { say } from './words';

const VIEWS = [
  { id: 'cards', title: say('Progress', '進み具合') },
  { id: 'make', title: say('Edit', '編集') },
] as const;
type View = (typeof VIEWS)[number]['id'];

type MakerProps = Pick<PartProps, 'kept' | 'tables' | 'onEdit'> & {
  id: string;
  flow: Flow;
  boards: readonly Board[];
};
function Maker({ id, flow, kept, tables, boards, onEdit }: MakerProps) {
  const { boards: all } = kept;
  const asked = useMemo(
    () =>
      Object.values(all)
        .filter((board) => begins(board, id))
        .flatMap(fieldsOn),
    [all, id],
  );
  return (
    <>
      <div className="fields">
        <FormField label={say('Name', '名前')}>
          {(control) => (
            <NameField
              {...control}
              value={flow.name}
              onName={(name) => kept.changeFlow(id, { ...flow, name })}
            />
          )}
        </FormField>
      </div>
      <FlowMaker
        name={flow.name}
        asked={asked}
        tables={tables}
        organization={kept.organization}
        diagram={flow.drawing}
        onTable={() => newTable(kept, tables, boards[0]?.name ?? flow.name, asked)}
        onEdit={onEdit}
        onChange={(drawing = flowFrom()) => kept.changeFlow(id, { ...flow, drawing })}
      />
    </>
  );
}

export function Flows({ kept, tables, library, open, onOpen, onEdit, isEdited }: PartProps) {
  const [view, setView] = useState<View>(isEdited ? 'make' : 'cards');
  const flow = kept.flows[open ?? ''];
  const boardsOf = (id: string): Board[] =>
    Object.values(kept.boards).filter((board) => begins(board, id));
  const runsOf = (id: string): Run[] => kept.runs.filter((run) => run.flow === id);
  const show = (id: string, next: View): void => {
    setView(next);
    onOpen(id);
  };
  if (open !== undefined && flow !== undefined) {
    const boards = boardsOf(open);
    return (
      <>
        <Heading name={flow.name} onClose={() => onOpen()}>
          <Removing
            name={flow.name}
            says={say(
              'Its cards go too. What was saved in the DB stays there.',
              'このフローのカードも消えます。DB に保存したデータは残ります。',
            )}
            onRemove={() => {
              onOpen();
              kept.changeFlow(open);
              runsOf(open).forEach(({ id }) => void kept.removeRun(id));
            }}
          />
        </Heading>
        <div className="row">
          {boards.length > 0 && (
            <p>
              {say(
                `Boards that begin it: ${boards.map(({ name }) => name).join(', ')}`,
                `このフローを流すボード：${boards.map(({ name }) => name).join('、')}`,
              )}
            </p>
          )}
          <Button
            onClick={() =>
              onEdit(
                'board',
                newBoard(kept, flow.name, neededIn(workflowOf(flow.drawing), tables), open),
              )
            }
          >
            {say('Make a board for it', 'このフローのボードを作る')}
          </Button>
        </div>
        <Views label={flow.name} views={VIEWS} view={view} onView={setView}>
          {view === 'cards' ? (
            <Cards id={open} drawing={flow.drawing} tables={tables} library={library} kept={kept} />
          ) : (
            <Maker
              id={open}
              flow={flow}
              kept={kept}
              tables={tables}
              boards={boards}
              onEdit={onEdit}
            />
          )}
        </Views>
      </>
    );
  }
  return (
    <>
      <Making onMake={() => show(newFlow(kept), 'make')} />
      <Listing
        label={say('Flows', 'フロー')}
        heads={[say('Boards that begin it', '流すボード'), say('Waiting', '承認待ち')]}
        items={Object.entries(kept.flows).map(([id, { name }]) => ({
          id,
          name,
          says: [
            boardsOf(id)
              .map((board) => board.name)
              .join(say(', ', '、')) || say('None', 'なし'),
            String(runsOf(id).filter((run) => waitsFor(run) !== undefined).length),
          ],
        }))}
        none={say('There is no flow yet.', 'まだフローがありません。')}
        onOpen={(id) => show(id, 'cards')}
      />
    </>
  );
}
