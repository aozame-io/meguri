/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { organizationJa } from '@najimu/organization/preact';
import { Button, ja, Notice, TabPanel, Tabs, UiProvider } from '@najimu/ui/preact';
import { useMemo, useState } from 'preact/hooks';

import { Boards } from './boards';
import { Flows } from './flows';
import { People } from './people';
import type { Store } from './store';
import { Tables } from './tableList';
import { library as libraryOf, tablesOf } from './tables';
import { useKept, type Loaded } from './useKept';
import { lang, say } from './words';

const PARTS = [
  { id: 'database', title: 'DB' },
  { id: 'board', title: say('Boards', 'ボード') },
  { id: 'flow', title: say('Flows', 'フロー') },
  { id: 'people', title: say('Organization', '組織') },
] as const;
type Part = (typeof PARTS)[number]['id'];

export type AppProps = { store: Store; loaded: Loaded };
function Pages({ store, loaded }: AppProps) {
  const kept = useKept(store, loaded);
  const [part, setPart] = useState<Part>('board');
  /** Which one is open in each part. Without one, there is the list. */
  const [open, setOpen] = useState<Readonly<Partial<Record<Part, string>>>>({});
  const [isEdited, setIsEdited] = useState(false);
  const tables = useMemo(() => tablesOf(kept.database), [kept.database]);
  const library = useMemo(
    () => libraryOf(tables, kept.rows, kept.organization),
    [tables, kept.rows, kept.organization],
  );
  const openIn = (where: Part, id?: string): void => {
    setPart(where);
    setOpen(({ [where]: _before, ...others }) =>
      id === undefined ? others : { ...others, [where]: id },
    );
  };
  const given = {
    kept,
    tables,
    library,
    open: open[part],
    onOpen: (id?: string) => openIn(part, id),
    onEdit(where: Part, id: string) {
      setIsEdited(true);
      openIn(where, id);
    },
    isEdited,
  };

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
        onSelect={(next) => {
          setIsEdited(false);
          setPart(next);
        }}
      />
      <TabPanel tabs="part" selected={part}>
        <div className="page">
          {part === 'database' && <Tables {...given} />}
          {part === 'board' && <Boards {...given} />}
          {part === 'flow' && <Flows {...given} />}
          {part === 'people' && (
            <People organization={kept.organization} onChange={kept.changeOrganization} />
          )}
        </div>
      </TabPanel>
    </main>
  );
}

export function App(props: AppProps) {
  return (
    <UiProvider
      locale={lang === 'ja' ? 'ja-JP' : 'en-US'}
      theme="system"
      words={{ ja: [ja, organizationJa] }}
    >
      <Pages {...props} />
    </UiProvider>
  );
}
