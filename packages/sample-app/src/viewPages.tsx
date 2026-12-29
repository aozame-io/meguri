/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The views: which there are, what is in one, and what it is put together of. */
import { ChartBarIcon, PencilIcon } from '@najimu/icons/preact';
import {
  Button,
  Card,
  Choice,
  DataTable,
  Empty,
  Fieldset,
  Heading,
  InlineEdit,
  Muted,
} from '@najimu/ui/preact';

import { Listing } from './listing';
import { newDashboard } from './make';
import { More, type Removal } from './more';
import { Head, type PartProps } from './part';
import { linkTo } from './route';
import type { Look } from './settings';
import type { Row, View } from './store';
import { valueOf, type Library, type Table } from './tables';
import { usersOf } from './users';
import { groupsAt } from './views';
import { EDIT, NAME, say } from './words';

const VIEW = say('View', 'ビュー');
const DASHBOARD = say('Make a dashboard of it', 'ダッシュボードを作る');

function removalOf({ kept, go }: PartProps, id: string): Removal {
  const users = usersOf(kept, id);
  const used =
    users.length === 0
      ? ''
      : say(` It is used in: ${users.join(', ')}.`, `「${users.join('」「')}」で使っています。`);
  return {
    says: `${say('The data stays in its tables.', '元のテーブルのデータは消えません。')}${used}`,
    onRemove() {
      go({ part: 'database' });
      kept.changeView(id);
    },
  };
}

function Preview({ table, library }: { table: Table; library: Library }) {
  const columns = table.fields.map((field) => {
    const isNumber = field.asks === 'number';
    const says = (row: Row): string => library.says(field, valueOf(row, field));
    return {
      id: field.id,
      title: field.title,
      sortable: true,
      nowrap: field.asks !== 'long',
      end: isNumber && !field.isNumbered,
      value: (row: Row) => {
        const value = valueOf(row, field);
        if (value === '') return undefined;
        return isNumber ? Number(value) : says(row);
      },
      cell: says,
    };
  });
  return (
    <Card className="listed">
      <DataTable
        label={table.title}
        columns={columns}
        rows={library.rowsOf(table.id)}
        empty={<Empty title={say('There is nothing in it yet.', 'まだデータがありません。')} />}
      />
    </Card>
  );
}

/** Which fields it has: of its own table, and of those that this refers to. */
function Picking({
  id,
  view,
  kept,
  tables,
}: Pick<PartProps, 'kept' | 'tables'> & { id: string; view: View }) {
  const { fields: chosen } = view;
  return (
    <Card>
      <div className="picking">
        {groupsAt(tables, view.table).map(({ key, title, prefix, fields }) => (
          <Fieldset key={key} legend={title}>
            {fields.map((field) => {
              const isIn = chosen.includes(field.id);
              const isOnly = isIn && chosen.length === 1;
              const next = isIn ? chosen.filter((one) => one !== field.id) : [...chosen, field.id];
              return (
                <Choice
                  key={field.id}
                  type="checkbox"
                  checked={isIn}
                  // Without any of them there would be nothing to see
                  disabled={isOnly}
                  onChange={() => kept.changeView(id, { ...view, fields: next })}
                >
                  {field.title.slice(prefix.length)}
                </Choice>
              );
            })}
          </Fieldset>
        ))}
      </div>
    </Card>
  );
}

export function OneView({ id, view, ...props }: PartProps & { id: string; view: View }) {
  const { kept, tables, library, route, go } = props;
  const own = { part: 'database', id } as const;
  const isEdited = route.view === 'edit';
  const table = library.sources.find((one) => one.id === id);
  const base = tables.find((one) => one.id === view.table);
  return (
    <>
      <Head
        back={linkTo({ part: 'database' })}
        title={
          isEdited ? (
            <InlineEdit
              label={NAME}
              value={view.name}
              onSave={(name) => {
                if (name.trim() !== '') kept.changeView(id, { ...view, name: name.trim() });
              }}
            />
          ) : (
            view.name
          )
        }
      >
        {isEdited ? (
          <Button tone="primary" onClick={() => go(own)}>
            {say('Done', '完了')}
          </Button>
        ) : (
          <Button onClick={() => go({ ...own, view: 'edit' })}>
            <PencilIcon />
            {say('Choose the fields', '項目を選ぶ')}
          </Button>
        )}
        <More
          name={view.name}
          items={
            table === undefined
              ? []
              : [
                  {
                    title: DASHBOARD,
                    icon: <ChartBarIcon />,
                    onClick() {
                      const board = newDashboard(kept, table, library.rowsOf(id));
                      go({ part: 'board', id: board, view: 'edit' });
                    },
                  },
                ]
          }
          removal={removalOf(props, id)}
        />
      </Head>
      {table === undefined || base === undefined ? (
        <Empty title={say('Its table is gone.', '元のテーブルがなくなりました。')} />
      ) : (
        <>
          <Muted>
            {say(
              `A view of “${base.title}”, with the tables that it refers to. It is only to look at: change the data in its tables. Where nothing is referred to, the field is empty.`,
              `「${base.title}」に、参照先のテーブルをつないだビューです。見るだけで、データは元のテーブルで直します。参照先がないときは、その欄が空になります。`,
            )}
          </Muted>
          {isEdited ? <Picking id={id} view={view} kept={kept} tables={tables} /> : null}
          <Preview table={table} library={library} />
        </>
      )}
    </>
  );
}

export function ViewList({ look, ...props }: PartProps & { look: Look }) {
  const { kept, tables, library } = props;
  const views = Object.entries(kept.views);
  return (
    <>
      <Heading level={2}>{say('Views', 'ビュー')}</Heading>
      {views.length > 0 && (
        <Listing
          look={look}
          label={say('Views', 'ビュー')}
          heads={[say('Begins at', '元のテーブル'), say('Rows', 'データ')]}
          items={views.map(([id, { name, table }]) => ({
            id,
            name,
            href: linkTo({ part: 'database', id }),
            says: [
              tables.find((one) => one.id === table)?.title ?? '—',
              String(library.rowsOf(id).length),
            ],
          }))}
          none=""
          renderMore={(id) => (
            <More
              name={`${VIEW}: ${kept.views[id]?.name ?? ''}`}
              items={[
                {
                  title: EDIT,
                  icon: <PencilIcon />,
                  href: linkTo({ part: 'database', id, view: 'edit' }),
                },
              ]}
              removal={removalOf(props, id)}
            />
          )}
        />
      )}
      <Muted>
        {say(
          'A view shows tables that refer to each other as one. Make it with “…” of the table that it begins with.',
          'ビューは、つながっているテーブルを 1 つの表として見せるものです。もとになるテーブルの「…」から作ります。',
        )}
      </Muted>
    </>
  );
}
