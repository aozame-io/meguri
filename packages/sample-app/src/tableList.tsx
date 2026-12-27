/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The tables: a list, what is in each of them, and the drawing that they are made in. */
import { Button } from '@najimu/ui/preact';
import { DiagramEditor } from 'meguri/preact';
import { useState } from 'preact/hooks';

import { Listing } from './listing';
import { Heading, Views, type PartProps } from './part';
import { Data } from './rows';
import { say } from './words';

const VIEWS = [
  { id: 'list', title: say('Tables', 'テーブル') },
  { id: 'design', title: say('Design', '設計図') },
] as const;

export function Tables({ kept, tables, library, open, onOpen }: PartProps) {
  const [view, setView] = useState<(typeof VIEWS)[number]['id']>('list');
  const table = tables.find(({ id }) => id === open);
  if (table !== undefined)
    return (
      <>
        <Heading name={table.title} onClose={() => onOpen()} />
        <Data table={table} library={library} kept={kept} />
      </>
    );
  return (
    <Views label="DB" views={VIEWS} view={view} onView={setView}>
      {view === 'list' ? (
        <>
          <Listing
            label={say('Tables', 'テーブル')}
            heads={[say('Columns', '項目'), say('Rows', 'データの数')]}
            items={tables.map(({ id, title, fields }) => ({
              id,
              name: title,
              says: [
                fields.map((field) => field.title).join(say(', ', '、')),
                String(library.rowsOf(id).length),
              ],
            }))}
            none={say(
              'There is no table yet. Make one under “Design”.',
              'まだテーブルがありません。「設計図」で追加してください。',
            )}
            onOpen={onOpen}
          />
          <div>
            <Button onClick={() => setView('design')}>
              {say('Add or change tables', 'テーブルを追加・変更する')}
            </Button>
          </div>
        </>
      ) : (
        <>
          <p>
            {say(
              'For a relation, choose a table, and drag the arrow beside it to the table that refers to it. The description of a table or column is its name in the lists and on the boards.',
              'リレーションは、テーブルを選んで、横の矢印を参照する側のテーブルまで引くと作れます。テーブルや列の「説明」は、一覧やボードに出る名前になります。',
            )}
          </p>
          <DiagramEditor
            className="editor"
            label={say('The design of the database', 'DB の設計図')}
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
