/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The tables: a list, what is in each of them, and the drawing that they are made in. */
import { Button } from '@najimu/ui/preact';
import { DiagramEditor, workflowOf } from 'meguri/preact';
import { useState } from 'preact/hooks';

import { withoutTable } from './design';
import { Fields } from './fields';
import { savesIn } from './flow';
import { choosesFrom } from './form';
import { Listing, Making, Removing } from './listing';
import { newBoard, newDashboard, newFlow, newTable } from './make';
import { Heading, Views, type PartProps } from './part';
import { Data } from './rows';
import { askedOf, type Table } from './tables';
import { EDIT, say } from './words';

const VIEWS = [
  { id: 'list', title: say('Tables', 'テーブル') },
  { id: 'design', title: say('ER diagram', 'ER 図') },
] as const;
type View = (typeof VIEWS)[number]['id'];
const ONE = [
  { id: 'data', title: say('Data', 'データ') },
  { id: 'fields', title: say('Fields', '項目') },
] as const;
type OneView = (typeof ONE)[number]['id'];

type GoneProps = Pick<PartProps, 'kept' | 'tables' | 'onOpen'> & {
  table: Table;
  isInList?: boolean;
};
/** Takes a table away. Other tables that refer to it keep it, and who else uses it is told before. */
function Gone({ kept, tables, onOpen, table, isInList = false }: GoneProps) {
  const isHeld = tables.some(
    (other) => other !== table && other.fields.some(({ refers }) => refers?.table === table.id),
  );
  const users = [
    ...Object.values(kept.boards).filter((board) => choosesFrom(board, table.id)),
    ...Object.values(kept.flows).filter(({ drawing }) => savesIn(workflowOf(drawing), table.id)),
  ].map(({ name }) => name);
  const used = say(
    ` It is used in: ${users.join(', ')}.`,
    `「${users.join('」「')}」で使っています。`,
  );
  return (
    <Removing
      name={table.title}
      isInList={isInList}
      isHeld={isHeld}
      says={`${say('What is in it can no longer be seen.', '中のデータも見られなくなります。')}${users.length > 0 ? used : ''}`}
      onRemove={() => {
        onOpen();
        kept.changeDatabase(withoutTable(kept.database, table.id));
      }}
    />
  );
}

type ActionsProps = Omit<GoneProps, 'table' | 'isInList'> & { id: string; onChange: () => void };
/** What is done to a table from the list. */
function Actions({ id, onChange, ...known }: ActionsProps) {
  const table = known.tables.find((one) => one.id === id);
  return table === undefined ? null : (
    <>
      <Button size="s" aria-label={`${EDIT}: ${table.title}`} onClick={onChange}>
        {EDIT}
      </Button>
      <Gone {...known} table={table} isInList />
    </>
  );
}

export function Tables(props: PartProps) {
  const { kept, tables, library, open, onOpen, onEdit, isEdited } = props;
  const [view, setView] = useState<View>('list');
  const [one, setOne] = useState<OneView>(isEdited ? 'fields' : 'data');
  const show = (id: string, next: OneView): void => {
    setOne(next);
    onOpen(id);
  };
  const opened = tables.find(({ id }) => id === open);
  if (opened !== undefined) {
    const saving = Object.entries(kept.flows).find(([, { drawing }]) =>
      savesIn(workflowOf(drawing), opened.id),
    )?.[0];
    return (
      <>
        <Heading name={opened.title} onClose={() => onOpen()}>
          <Gone kept={kept} tables={tables} onOpen={onOpen} table={opened} />
        </Heading>
        <div className="row">
          <Button
            onClick={() => {
              const flow = saving ?? newFlow(kept, opened.title, opened.id);
              onEdit('board', newBoard(kept, opened.title, askedOf(opened), flow));
            }}
          >
            {say('Make a board for it', 'このテーブルに入れるボードを作る')}
          </Button>
          <Button
            onClick={() => onEdit('board', newDashboard(kept, opened, library.rowsOf(opened.id)))}
          >
            {say('Make a dashboard of it', 'このテーブルのダッシュボードを作る')}
          </Button>
          <Button onClick={() => onEdit('flow', newFlow(kept, opened.title, opened.id))}>
            {say('Make a flow for it', 'このテーブルに保存するフローを作る')}
          </Button>
        </div>
        <Views label={opened.title} views={ONE} view={one} onView={setOne}>
          {one === 'data' ? (
            <Data table={opened} library={library} kept={kept} />
          ) : (
            <Fields table={opened} tables={tables} kept={kept} />
          )}
        </Views>
      </>
    );
  }
  return (
    <Views label="DB" views={VIEWS} view={view} onView={setView}>
      {view === 'list' ? (
        <>
          <Making onMake={() => show(newTable(kept, tables), 'fields')} />
          <Listing
            label={say('Tables', 'テーブル')}
            heads={[say('Fields', '項目'), say('Rows', 'データ')]}
            items={tables.map(({ id, title, fields }) => ({
              id,
              name: title,
              says: [String(fields.length), String(library.rowsOf(id).length)],
            }))}
            none={say('There is no table yet.', 'まだテーブルがありません。')}
            onOpen={(id) => show(id, 'data')}
            renderActions={(id) => (
              <Actions
                kept={kept}
                tables={tables}
                onOpen={onOpen}
                id={id}
                onChange={() => show(id, 'fields')}
              />
            )}
          />
          {tables.some(({ fields }) => fields.some(({ refers }) => refers !== undefined)) && (
            <p>
              {say(
                'A table that another table refers to cannot be deleted.',
                'ほかのテーブルが参照しているテーブルは、削除できません。',
              )}
            </p>
          )}
        </>
      ) : (
        <>
          <p>
            {say(
              'For a relation, choose a table, and drag the arrow beside it to the table that refers to it. Press a column twice to change it.',
              'リレーションは、テーブルを選んで、横の矢印を参照する側のテーブルまで引くと作れます。列は、2 回押すと直せます。',
            )}
          </p>
          <DiagramEditor
            className="editor"
            label={say('The ER diagram of the database', 'DB の ER 図')}
            name="database"
            only="database"
            diagram={kept.database}
            onChange={kept.changeDatabase}
          />
        </>
      )}
    </Views>
  );
}
