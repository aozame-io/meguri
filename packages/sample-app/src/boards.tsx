/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The boards: a list, and each to be filled in or to be put together. */
import { FormField, Notice, Select, TextField } from '@najimu/ui/preact';
import { useMemo, useState } from 'preact/hooks';

import { Filling } from './filling';
import { formFrom } from './form';
import { FormMaker } from './formMaker';
import { Listing, Making, Removing } from './listing';
import { Heading, Views, type PartProps } from './part';
import type { Table } from './tables';
import { flowOf, type Board } from './useKept';
import { say } from './words';

const VIEWS = [
  { id: 'fill', title: say('Fill in', '入力する') },
  { id: 'make', title: say('Make the board', 'ボードを作る') },
] as const;
type View = (typeof VIEWS)[number]['id'];
const NO_FLOW = say('None', 'なし');

type Props = PartProps & {
  /** To where one sees what was filled in. */
  onFollow: (part: 'database' | 'flow', id: string) => void;
};
type OneProps = Omit<Props, 'open' | 'tables'> & { id: string; board: Board; table: Table };

function BoardMaker({ id, board, table, kept, library }: OneProps) {
  const drawing = useMemo(() => board.form ?? formFrom(table), [board.form, table]);
  const { form: _form, ...withoutForm } = board;
  const { flow: _flow, ...withoutFlow } = board;
  return (
    <>
      <div className="fields">
        <FormField label={say('Name', '名前')}>
          {(control) => (
            <TextField
              {...control}
              value={board.name}
              onInput={(event) =>
                kept.changeBoard(id, { ...board, name: event.currentTarget.value })
              }
            />
          )}
        </FormField>
        <FormField label={say('Flow that it goes through', '使うフロー')}>
          {(control) => (
            <Select
              {...control}
              value={board.flow ?? ''}
              onChange={({ currentTarget: { value } }) =>
                kept.changeBoard(id, { ...withoutFlow, ...(value !== '' && { flow: value }) })
              }
            >
              <option value="">{NO_FLOW}</option>
              {Object.entries(kept.flows).map(([flow, { name }]) => (
                <option key={flow} value={flow}>
                  {name}
                </option>
              ))}
            </Select>
          )}
        </FormField>
      </div>
      <FormMaker
        table={table}
        diagram={drawing}
        library={library}
        onChange={(next) =>
          kept.changeBoard(id, { ...withoutForm, ...(next !== undefined && { form: next }) })
        }
      />
    </>
  );
}
function BoardFilling({ id, board, table, kept, library, onFollow }: OneProps) {
  const drawing = useMemo(() => board.form ?? formFrom(table), [board.form, table]);
  const flow = flowOf(kept, board);
  return (
    <Filling
      title={board.name}
      table={table}
      form={drawing}
      flow={flow}
      board={id}
      library={library}
      onSend={(draft) => kept.addRow(table.id, draft)}
      onFollow={() =>
        flow === undefined ? onFollow('database', table.id) : onFollow('flow', flow.id)
      }
    />
  );
}

export function Boards({ tables, open, onOpen, ...rest }: Props) {
  const { kept } = rest;
  const [view, setView] = useState<View>('fill');
  const board = kept.boards[open ?? ''];
  const tableOf = (id: string): Table | undefined => tables.find((table) => table.id === id);
  const show = (id: string, next: View): void => {
    setView(next);
    onOpen(id);
  };
  if (open !== undefined && board !== undefined) {
    const table = tableOf(board.table);
    const one = { ...rest, id: open, board, onOpen };
    return (
      <>
        <Heading name={board.name} onClose={() => onOpen()}>
          <Removing
            name={board.name}
            says={say(
              'What was filled in on it stays in the database.',
              '入力したデータは DB に残ります。',
            )}
            onRemove={() => {
              onOpen();
              kept.changeBoard(open);
            }}
          />
        </Heading>
        {table === undefined ? (
          <Notice tone="warning">
            {say(
              'The table that this board fills is no longer there.',
              'このボードの保存先のテーブルは、もうありません。',
            )}
          </Notice>
        ) : (
          <>
            <p>{say(`It is kept in: ${table.title}`, `保存先のテーブル: ${table.title}`)}</p>
            <Views label={board.name} views={VIEWS} view={view} onView={setView}>
              {view === 'fill' ? (
                <BoardFilling {...one} table={table} />
              ) : (
                <BoardMaker {...one} table={table} />
              )}
            </Views>
          </>
        )}
      </>
    );
  }
  return (
    <>
      <Listing
        label={say('Boards', 'ボード')}
        heads={[say('Kept in', '保存先のテーブル'), say('Flow', 'フロー')]}
        items={Object.entries(kept.boards).map(([id, one]) => ({
          id,
          name: one.name,
          says: [
            tableOf(one.table)?.title ?? say('It is gone', 'なくなりました'),
            kept.flows[one.flow ?? '']?.name ?? NO_FLOW,
          ],
        }))}
        none={say('There is no board yet.', 'まだボードがありません。')}
        onOpen={(id) => show(id, 'fill')}
      />
      <h2>{say('A new board', '新しいボード')}</h2>
      {tables.length === 0 ? (
        <p>
          {say(
            'A board needs a table to keep things in. Make one under “DB” first.',
            '先に「DB」で、保存先のテーブルを追加してください。',
          )}
        </p>
      ) : (
        <Making
          action={say('Make a board', 'ボードを作る')}
          onMake={(name, data) => {
            const table = data.get('table');
            if (typeof table !== 'string') return;
            const id = crypto.randomUUID();
            kept.changeBoard(id, { name, table });
            show(id, 'make');
          }}
        >
          <FormField label={say('Keep it in', '保存先のテーブル')}>
            {(control) => (
              <Select {...control} name="table">
                {tables.map(({ id, title }) => (
                  <option key={id} value={id}>
                    {title}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
        </Making>
      )}
    </>
  );
}
