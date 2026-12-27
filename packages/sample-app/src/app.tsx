/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { Button, ja, Notice, Select, TabPanel, Tabs, UiProvider } from '@najimu/ui/preact';
import { DiagramEditor } from 'meguri/preact';
import { useMemo, useState } from 'preact/hooks';

import { Filling } from './filling';
import { flowFrom } from './flow';
import { FlowMaker } from './flowMaker';
import { formFrom } from './form';
import { FormMaker } from './formMaker';
import { Rows } from './rows';
import type { Store } from './store';
import { library as libraryOf, tablesOf, type Library, type Table } from './tables';
import { useKept, type Kept, type Loaded } from './useKept';
import { lang, say } from './words';

const PARTS = [
  { id: 'database', title: 'DB' },
  { id: 'board', title: say('Board', 'ボード') },
  { id: 'flow', title: say('Workflow', 'ワークフロー') },
] as const;
/** The first of each is what is seen when it is opened. */
const VIEWS = {
  database: [
    { id: 'design', title: say('Design', '設計図') },
    { id: 'data', title: say('Data', 'データ') },
  ],
  // A board is a form: what the code calls a form is a board on the page
  board: [
    { id: 'fill', title: say('Fill in', '入力する') },
    { id: 'form', title: say('Make the board', 'ボードを作る') },
  ],
  flow: [
    { id: 'cards', title: say('Progress', '進み具合') },
    { id: 'flow', title: say('Make the flow', '流れを作る') },
  ],
} as const;
type Part = keyof typeof VIEWS;
type View = (typeof VIEWS)[Part][number]['id'];

type PageProps = {
  view: Exclude<View, 'design'>;
  table: Table;
  library: Library;
  kept: Kept;
  /** To the cards of what was filled in. */
  onFollow: () => void;
};
/** What there is to see and to do for one table. */
function Page({ view, table, library, kept, onFollow }: PageProps) {
  const board = kept.boards[table.id];
  const form = useMemo(() => board?.form ?? formFrom(table), [board?.form, table]);
  const flow = useMemo(() => board?.flow ?? flowFrom(), [board?.flow]);
  const { form: _form, ...withoutForm } = board ?? {};
  const { flow: _flow, ...withoutFlow } = board ?? {};
  if (view === 'form')
    return (
      <FormMaker
        table={table}
        diagram={form}
        library={library}
        onChange={(next) =>
          kept.changeBoard(table.id, { ...withoutForm, ...(next !== undefined && { form: next }) })
        }
      />
    );
  if (view === 'flow')
    return (
      <FlowMaker
        table={table}
        diagram={flow}
        onChange={(next) =>
          kept.changeBoard(table.id, { ...withoutFlow, ...(next !== undefined && { flow: next }) })
        }
      />
    );
  if (view === 'fill')
    return (
      <Filling
        table={table}
        form={form}
        flow={flow}
        library={library}
        onSend={(draft) => kept.addRow(table.id, draft)}
        onFollow={onFollow}
      />
    );
  return <Rows look={view} table={table} form={form} flow={flow} library={library} kept={kept} />;
}

export type AppProps = { store: Store; loaded: Loaded };
function Pages({ store, loaded }: AppProps) {
  const kept = useKept(store, loaded);
  const { database, boards, rows } = kept;
  const [part, setPart] = useState<Part>('board');
  const [views, setViews] = useState<Record<Part, View>>({
    database: 'design',
    board: 'fill',
    flow: 'cards',
  });
  const [chosen, setChosen] = useState<string>();
  const tables = useMemo(() => tablesOf(database), [database]);
  const library = useMemo(() => libraryOf(tables, rows), [tables, rows]);
  const table =
    tables.find(({ id }) => id === chosen) ??
    tables.find(({ id }) => boards[id] !== undefined) ??
    tables[0];
  const view = views[part];
  const look = (next: View): void => setViews((all) => ({ ...all, [part]: next }));

  const page =
    view === 'design' ? (
      <>
        <p>
          {say(
            'Each table gets a board and a workflow. A new one is under “Database table” in the shapes; press a table to change its columns.',
            '表ごとに、ボードとワークフローができます。新しい表は、図形の「DB のテーブル」から置きます。表を押すと、右で項目を変えられます。',
          )}
        </p>
        <DiagramEditor
          className="editor"
          label={say('The design of the database', 'DB の設計図')}
          name="database"
          defaultOpenShapes={['entities']}
          diagram={database}
          onChange={kept.changeDatabase}
        />
      </>
    ) : table === undefined ? (
      <Notice>
        {say(
          'There is no table yet. Make one in the design of the database.',
          'まだ表がありません。「DB」の設計図で作ってください。',
        )}
      </Notice>
    ) : (
      <>
        <label className="row">
          {part === 'board' ? say('Board', 'ボード') : say('Table', '表')}
          <Select value={table.id} onChange={(event) => setChosen(event.currentTarget.value)}>
            {tables.map(({ id, title }) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </Select>
        </label>
        <Page
          key={`${view} ${table.id}`}
          view={view}
          table={table}
          library={library}
          kept={kept}
          onFollow={() => {
            setPart('flow');
            setViews((all) => ({ ...all, flow: 'cards' }));
          }}
        />
      </>
    );
  return (
    <main>
      <header>
        <h1>{say('Sample app', 'サンプルアプリ')}</h1>
        <a href={lang === 'ja' ? '?lang=en' : '?lang=ja'} lang={lang === 'ja' ? 'en' : 'ja'}>
          {say('日本語', 'English')}
        </a>
      </header>
      {kept.hasFailed ? (
        <Notice
          tone="danger"
          alert
          actions={
            <Button onClick={kept.write}>
              {say('Keep the drawings again', '図をもう一度保存')}
            </Button>
          }
        >
          {say('The last change could not be kept.', '最後の変更を保存できませんでした。')}
        </Notice>
      ) : null}
      <Tabs
        id="part"
        label={say('Pages', 'ページ')}
        items={PARTS}
        selected={part}
        onSelect={setPart}
      />
      <TabPanel tabs="part" selected={part}>
        <div className="page">
          <Tabs
            id="view"
            label={PARTS.find(({ id }) => id === part)?.title ?? ''}
            items={VIEWS[part]}
            selected={view}
            onSelect={look}
          />
          <TabPanel tabs="view" selected={view}>
            <div className="page">{page}</div>
          </TabPanel>
        </div>
      </TabPanel>
    </main>
  );
}

export function App(props: AppProps) {
  return (
    <UiProvider locale={lang === 'ja' ? 'ja-JP' : 'en-US'} theme="system" words={{ ja }}>
      <Pages {...props} />
    </UiProvider>
  );
}
