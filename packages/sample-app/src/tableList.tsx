/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The tables: a list, what is in each of them, and the drawing that they are made in. */
import {
  ChartBarIcon,
  GitBranchIcon,
  LayoutIcon,
  LinkIcon,
  PencilIcon,
  PlusIcon,
} from '@najimu/icons/preact';
import { Button, InlineEdit, Muted } from '@najimu/ui/preact';
import { workflowOf } from 'meguri/preact';

import { APPLY, Apply } from './applyPage';
import { AppTableList, OneAppTable } from './appTablePages';
import { isOfApp } from './appTables';
import { withTitle } from './design';
import { Entry } from './entry';
import { AddField, Fields } from './fields';
import { savesIn } from './flow';
import { Listing, LookSwitch } from './listing';
import { newBoard, newDashboard, newFlow, newView } from './make';
import { MIGRATIONS, Migrations, OneMigration } from './migrationPages';
import { More, type Removal } from './more';
import { NewMenu } from './newMenu';
import { Head, Views, type PartProps } from './part';
import { Pending } from './pending';
import { linkTo } from './route';
import { Data } from './rows';
import { SavedBy } from './savedBy';
import { useLook } from './settings';
import { OneSnapshot, Snapshots, SNAPSHOTS, TakeSnapshot } from './snapshotPages';
import { TableDrawing } from './tableDrawing';
import { askedOf, nameOf, tablesOf, type Table } from './tables';
import { usersOf } from './users';
import { OneView, ViewList } from './viewPages';
import { viewsOf } from './views';
import { EDIT, NAME, PLACE_NAMES, say } from './words';

const LIST = 'list';
const VIEWS = [
  { id: LIST, title: say('Tables', 'テーブル') },
  { id: 'design', title: say('ER diagram', 'ER 図') },
  { id: MIGRATIONS, title: say('Migrations', 'マイグレーション') },
  { id: SNAPSHOTS, title: say('Snapshots', 'スナップショット') },
] as const;
const DATA = 'data';
const ONE = [
  { id: DATA, title: say('Data', 'データ') },
  { id: 'edit', title: say('Fields', '項目') },
] as const;

/** How a table is taken away. Other tables that refer to it keep it, and who else uses it is told before. */
function removalOf({ kept, tables, go, user }: PartProps, table: Table): Removal {
  const users = [...usersOf(kept, table.id), ...viewsOf(kept.views, tables, table.id)];
  const used = say(
    ` It is used in: ${users.join(', ')}.`,
    `「${users.join('」「')}」で使っています。`,
  );
  return {
    isHeld: tables.some(
      (other) => other !== table && other.fields.some(({ refers }) => refers?.table === table.id),
    ),
    says: `${say('What is in it goes too. The DB of before stays under “Snapshots”.', '中のデータも消えます。前の状態は「スナップショット」に残ります。')}${users.length > 0 ? used : ''}`,
    onRemove() {
      go({ part: 'database' });
      void kept.removeTable(table.id, user?.name);
    },
  };
}

function Opened({ table, ...props }: PartProps & { table: Table }) {
  const { user, kept, tables, library, route, go } = props;
  const by = user?.name;
  const { view, more } = route;
  const own = { part: 'database', id: table.id } as const;
  if (view === 'row') {
    const row = library.rowsOf(table.id).find(({ id }) => id === more?.[0]);
    const close = (): void => go(own);
    return (
      <>
        <Head
          back={linkTo(own)}
          title={row === undefined ? say('New row', '新しいデータ') : nameOf(table, row)}
        >
          {row !== undefined && (
            <More
              name={nameOf(table, row)}
              removal={{
                says: library.goneSays(table, [row]),
                onRemove() {
                  close();
                  void kept.removeRows(table.id, [row.id], by);
                },
              }}
            />
          )}
        </Head>
        <Entry
          table={table}
          library={library}
          row={row}
          onSave={(values) =>
            row === undefined
              ? kept.addRow({ table: table.id, values, by })
              : kept.putRow(table.id, { ...row, values, by })
          }
          onClose={close}
        />
        <SavedBy row={row} />
      </>
    );
  }
  const isEdited = view === 'edit';
  const { draft = kept.database } = kept;
  const drafted = isEdited ? tablesOf(draft) : tables;
  const now = drafted.find(({ id }) => id === table.id);
  const saving = Object.entries(kept.flows).find(([, { drawing }]) =>
    savesIn(workflowOf(drawing), table.id),
  )?.[0];
  return (
    <>
      <Head
        back={linkTo({ part: 'database' })}
        title={
          isEdited && now !== undefined ? (
            <InlineEdit
              label={NAME}
              value={now.title}
              onSave={(name) => {
                if (name.trim() !== '') kept.changeDraft(withTitle(draft, table.id, name.trim()));
              }}
            />
          ) : (
            table.title
          )
        }
      >
        {isEdited ? (
          now !== undefined && <AddField table={now} kept={kept} />
        ) : (
          <Button tone="primary" onClick={() => go({ ...own, view: 'row', more: ['new'] })}>
            <PlusIcon />
            {say('Add a row', 'データを追加')}
          </Button>
        )}
        <More
          name={table.title}
          items={[
            {
              title: say('Make a board for it', '入力するボードを作る'),
              icon: <LayoutIcon />,
              onClick() {
                const flow = saving ?? newFlow(kept, table.title, table.id);
                const id = newBoard(kept, table.title, askedOf(table), flow);
                go({ part: 'board', id, view: 'edit' });
              },
            },
            {
              title: say('Make a dashboard of it', 'ダッシュボードを作る'),
              icon: <ChartBarIcon />,
              onClick() {
                const id = newDashboard(kept, table, library.rowsOf(table.id));
                go({ part: 'board', id, view: 'edit' });
              },
            },
            {
              title: say('Make a view of it', 'つないで見るビューを作る'),
              icon: <LinkIcon />,
              onClick: () =>
                go({ part: 'database', id: newView(kept, tables, table), view: 'edit' }),
            },
            {
              title: say('Make a flow for it', '保存するフローを作る'),
              icon: <GitBranchIcon />,
              onClick: () =>
                go({ part: 'flow', id: newFlow(kept, table.title, table.id), view: 'edit' }),
            },
          ]}
          removal={removalOf(props, table)}
        />
      </Head>
      <Views
        label={table.title}
        views={ONE}
        view={isEdited ? 'edit' : DATA}
        onView={(next) => go(next === DATA ? own : { ...own, view: next })}
      >
        {isEdited && now !== undefined ? <Fields table={now} tables={drafted} kept={kept} /> : null}
        {isEdited && now === undefined ? (
          <Muted>
            {say(
              'This table is deleted in the changes that wait.',
              'このテーブルは、まだ反映していない変更の中で削除されています。',
            )}
          </Muted>
        ) : null}
        {!isEdited && <Data key={table.id} table={table} library={library} kept={kept} by={by} />}
      </Views>
      <Pending kept={kept} />
    </>
  );
}

const linkOf = (id: string, view?: string): string => linkTo({ part: 'database', id, view });

export function Tables(props: PartProps) {
  const { user, kept, tables, library, route, go } = props;
  const [look, setLook] = useLook();
  const opened = tables.find(({ id }) => id === route.id);
  if (opened !== undefined) return <Opened {...props} table={opened} />;
  const taken = kept.snapshots.find(({ id }) => id === route.more?.[0]);
  if (taken !== undefined) return <OneSnapshot key={taken.id} {...props} snapshot={taken} />;
  const change = kept.migrations.find(({ id }) => id === route.more?.[0]);
  if (change !== undefined) return <OneMigration {...props} migration={change} />;
  const own = library.sources.find(({ id }) => isOfApp(id) && id === route.id);
  if (own !== undefined) return <OneAppTable {...props} table={own} />;
  const seen = kept.views[route.id ?? ''];
  if (seen !== undefined && route.id !== undefined)
    return <OneView key={route.id} {...props} id={route.id} view={seen} />;
  if (route.view === APPLY && kept.draft) return <Apply {...props} draft={kept.draft} />;
  const isDrawn = route.view === 'design';
  const view = VIEWS.find(({ id }) => id === route.view)?.id ?? LIST;
  return (
    <>
      <Head title={PLACE_NAMES.database}>
        {view === SNAPSHOTS && <TakeSnapshot kept={kept} user={user} />}
        {view === LIST && <NewMenu {...props} />}
      </Head>
      <Views
        label="DB"
        views={VIEWS}
        view={view}
        onView={(next) => go({ part: 'database', ...(next !== LIST && { view: next }) })}
      >
        {isDrawn ? (
          <TableDrawing kept={kept} />
        ) : view === MIGRATIONS ? (
          <Migrations kept={kept} />
        ) : view === SNAPSHOTS ? (
          <Snapshots kept={kept} />
        ) : (
          <>
            <LookSwitch look={look} onLook={setLook} />
            <Listing
              look={look}
              label={say('Tables', 'テーブル')}
              heads={[say('Fields', '項目'), say('Rows', 'データ')]}
              items={tables.map(({ id, title, fields }) => ({
                id,
                name: title,
                href: linkOf(id),
                says: [String(fields.length), String(library.rowsOf(id).length)],
              }))}
              none={say('There is no table yet.', 'まだテーブルがありません。')}
              renderMore={(id) => {
                const table = tables.find((one) => one.id === id);
                return table === undefined ? null : (
                  <More
                    name={table.title}
                    items={[{ title: EDIT, icon: <PencilIcon />, href: linkOf(id, 'edit') }]}
                    removal={removalOf(props, table)}
                  />
                );
              }}
            />
            {tables.some(({ fields }) => fields.some(({ refers }) => refers !== undefined)) && (
              <Muted>
                {say(
                  'A table that another table refers to cannot be deleted.',
                  'ほかのテーブルが参照しているテーブルは、削除できません。',
                )}
              </Muted>
            )}
            <ViewList {...props} look={look} />
            <AppTableList library={library} look={look} />
          </>
        )}
      </Views>
      <Pending kept={kept} />
    </>
  );
}
