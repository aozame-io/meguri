/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { BuildingIcon, DatabaseIcon, GitBranchIcon, LayoutIcon } from '@najimu/icons/preact';
import { organizationJa } from '@najimu/organization/preact';
import { AppLayout, BottomNav, Button, ja, NavList, Notice, UiProvider } from '@najimu/ui/preact';
import { useMemo } from 'preact/hooks';

import { Account } from './account';
import { Boards } from './boards';
import { Flows } from './flows';
import type { Loaded } from './loading';
import { People } from './people';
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
  people: <BuildingIcon />,
} as const;
const PARTS = (['board', 'database', 'flow', 'people'] as const).map((part) => ({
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
  const { database, rows, views, organization } = kept;
  const user = userIn(organization, settings.user);
  const tables = useMemo(() => tablesOf(database), [database]);
  const library = useMemo(
    () => libraryOf(tables, rows, organization, user, viewsAs(views, tables, rows)),
    [tables, rows, organization, user, views],
  );
  const given = { user, kept, tables, library, route, go };
  const places = PARTS.map(({ part: place, title, href, icon }) => ({
    title,
    href,
    icon,
    current: place === part,
  }));
  const label = say('Pages', 'ページ');
  return (
    <AppLayout
      title={say('Sample app', 'サンプルアプリ')}
      actions={
        <Account
          members={organization.members}
          user={user}
          settings={settings}
          onChange={onSettings}
        />
      }
      nav={<NavList label={label} items={places} />}
      tabs={<BottomNav label={label} items={places} />}
      width="full"
    >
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
        {part === 'people' && <People {...given} />}
      </div>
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
      <AccentContext.Provider value={accent}>
        <Pages {...props} settings={settings} onSettings={change} />
      </AccentContext.Provider>
    </UiProvider>
  );
}
