/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { DatabaseIcon, GitBranchIcon, LayoutIcon } from '@najimu/icons/preact';
import { organizationJa } from '@najimu/organization/preact';
import {
  AppLayout,
  BottomNav,
  Button,
  ja,
  NavList,
  Notice,
  Toasts,
  UiProvider,
} from '@najimu/ui/preact';
import { useMemo, useState } from 'preact/hooks';

import { Account } from './account';
import { appTables } from './appTables';
import { BarContext } from './barContext';
import { Boards } from './boards';
import { Flows } from './flows';
import type { Loaded } from './loading';
import { useNarrow } from './narrow';
import { linkTo, useRoute } from './route';
import { ACCENTS, AccentContext, useSettings, type Change, type Settings } from './settings';
import type { Store } from './store';
import { Tables } from './tableList';
import { library as libraryOf, tablesOf } from './tables';
import { useKept } from './useKept';
import { userIn } from './user';
import { viewsAs } from './views';
import { lang, PLACE_NAMES, say } from './words';

const ICONS = {
  board: <LayoutIcon />,
  database: <DatabaseIcon />,
  flow: <GitBranchIcon />,
} as const;
const PARTS = (['board', 'database', 'flow'] as const).map((part) => ({
  part,
  title: PLACE_NAMES[part],
  href: linkTo({ part }),
  icon: ICONS[part],
}));

export type AppProps = { store: Store; loaded: Loaded };
type PagesProps = AppProps & { settings: Settings; onSettings: Change };
function Pages({ store, loaded, settings, onSettings }: PagesProps) {
  const kept = useKept(store, loaded);
  const [route, go] = useRoute();
  const { part } = route;
  const { database, rows, views, organization, boards, flows, runs } = kept;
  const user = userIn(organization, settings.user);
  const tables = useMemo(() => tablesOf(database), [database]);
  const own = useMemo(() => appTables({ boards, flows, runs }), [boards, flows, runs]);
  const library = useMemo(
    () => libraryOf(tables, rows, organization, user, [...viewsAs(views, tables, rows), ...own]),
    [tables, rows, organization, user, views, own],
  );
  const given = { user, kept, tables, library, route, go };
  const places = PARTS.map(({ part: place, title, href, icon }) => ({
    title,
    href,
    icon,
    current: place === part,
  }));
  const label = say('Pages', 'ページ');
  const isNarrow = useNarrow();
  const [start, setStart] = useState<HTMLElement | null>(null);
  const [end, setEnd] = useState<HTMLElement | null>(null);
  const bar = useMemo(() => ({ start, end }), [start, end]);
  return (
    <AppLayout
      title={<div ref={setStart} className="title" />}
      actions={
        <>
          <div ref={setEnd} className="does" />
          <Account
            members={organization.members}
            user={user}
            settings={settings}
            onChange={onSettings}
            isShort={isNarrow}
          />
        </>
      }
      // On a phone the menu at the lower end has the same pages
      {...(!isNarrow && { nav: <NavList label={label} items={places} /> })}
      navCollapsible="rail"
      navResizable
      navWidth={settings.side}
      onNavWidthChange={(side) => onSettings({ side })}
      tabs={<BottomNav label={label} items={places} />}
      width="full"
    >
      <BarContext.Provider value={bar}>
        <div className="page">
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
          {part === 'database' && <Tables {...given} />}
          {part === 'board' && <Boards {...given} />}
          {part === 'flow' && <Flows {...given} />}
        </div>
      </BarContext.Provider>
    </AppLayout>
  );
}

export function App(props: AppProps) {
  const [settings, change] = useSettings();
  const { theme, accent } = settings;
  const tokens = useMemo(() => {
    const dark = ACCENTS.find(({ value }) => value === accent)?.dark ?? accent;
    return { accent: { light: accent, dark } };
  }, [accent]);
  return (
    <UiProvider
      locale={lang === 'ja' ? 'ja-JP' : 'en-US'}
      theme={theme}
      tokens={tokens}
      words={{ ja: [ja, organizationJa] }}
    >
      <Toasts>
        <AccentContext.Provider value={accent}>
          <Pages {...props} settings={settings} onSettings={change} />
        </AccentContext.Provider>
      </Toasts>
    </UiProvider>
  );
}
