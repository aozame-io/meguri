/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The flows: a list, and for each what goes through it and the drawing of its way. */
import { FormField, TextField } from '@najimu/ui/preact';
import { useMemo, useState } from 'preact/hooks';

import { flowFrom, numbersIn, progressOf } from './flow';
import { FlowMaker } from './flowMaker';
import { Listing, Making, Removing } from './listing';
import { Heading, Views, type PartProps } from './part';
import { Cards } from './rows';
import type { Field, Table } from './tables';
import type { Board, Flow } from './useKept';
import { say } from './words';

const VIEWS = [
  { id: 'cards', title: say('Progress', '進み具合') },
  { id: 'make', title: say('Make the flow', 'フローを作る') },
] as const;
type View = (typeof VIEWS)[number]['id'];

type MakerProps = {
  flow: Flow;
  tables: readonly Table[];
  boards: readonly Board[];
  onChange: (flow: Flow) => void;
};
const withTable = (field: Field, { title }: Table): Field => ({
  ...field,
  title: say(`${title}: ${field.title}`, `${title}の${field.title}`),
});
function Maker({ flow, tables, boards, onChange }: MakerProps) {
  /** The numbers of what is filled in for it. Until a board uses it, those of all tables. */
  const numbers = useMemo(() => {
    const used = tables.filter(({ id }) => boards.some(({ table }) => table === id));
    const all = used.length === 0 ? tables : used;
    return all.flatMap((table) =>
      numbersIn(table).map((field) => (all.length === 1 ? field : withTable(field, table))),
    );
  }, [tables, boards]);
  return (
    <>
      <div className="fields">
        <FormField label={say('Name', '名前')}>
          {(control) => (
            <TextField
              {...control}
              value={flow.name}
              onInput={(event) => onChange({ ...flow, name: event.currentTarget.value })}
            />
          )}
        </FormField>
      </div>
      <FlowMaker
        name={flow.name}
        numbers={numbers}
        diagram={flow.drawing}
        onChange={(drawing = flowFrom()) => onChange({ ...flow, drawing })}
      />
    </>
  );
}

export function Flows({ kept, tables, library, open, onOpen }: PartProps) {
  const [view, setView] = useState<View>('cards');
  const flow = kept.flows[open ?? ''];
  const boardsOf = (id: string): Board[] =>
    Object.values(kept.boards).filter((board) => board.flow === id);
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
            isHeld={boards.length > 0}
            says={say(
              'What went through it stays in the database.',
              'このフローを通ったデータは DB に残ります。',
            )}
            onRemove={() => {
              onOpen();
              kept.changeFlow(open);
            }}
          />
        </Heading>
        <p>
          {boards.length === 0
            ? say(
                'No board uses it yet. Open a board, and choose it under “Make the board”.',
                'まだどのボードも使っていません。ボードを開いて、「ボードを作る」の「使うフロー」で選びます。',
              )
            : say(
                `Boards that use it: ${boards.map(({ name }) => name).join(', ')}`,
                `使っているボード: ${boards.map(({ name }) => name).join('、')}（使われている間は削除できません）`,
              )}
        </p>
        <Views label={flow.name} views={VIEWS} view={view} onView={setView}>
          {view === 'cards' ? (
            <Cards id={open} drawing={flow.drawing} tables={tables} library={library} kept={kept} />
          ) : (
            <Maker
              flow={flow}
              tables={tables}
              boards={boards}
              onChange={(next) => kept.changeFlow(open, next)}
            />
          )}
        </Views>
      </>
    );
  }
  const waiting = (id: string): number =>
    tables
      .flatMap((table) => library.rowsOf(table.id))
      .filter((row) => row.flow === id && progressOf(row).waitsFor !== undefined).length;
  return (
    <>
      <Listing
        label={say('Flows', 'フロー')}
        heads={[say('Boards that use it', '使っているボード'), say('Waiting', '承認待ち')]}
        items={Object.entries(kept.flows).map(([id, { name }]) => ({
          id,
          name,
          says: [
            boardsOf(id)
              .map((board) => board.name)
              .join(say(', ', '、')) || say('None', 'なし'),
            String(waiting(id)),
          ],
        }))}
        none={say('There is no flow yet.', 'まだフローがありません。')}
        onOpen={(id) => show(id, 'cards')}
      />
      <h2>{say('A new flow', '新しいフロー')}</h2>
      <Making
        action={say('Make a flow', 'フローを作る')}
        onMake={(name) => {
          const id = crypto.randomUUID();
          kept.changeFlow(id, { name, drawing: flowFrom() });
          show(id, 'make');
        }}
      />
    </>
  );
}
