/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import {
  BuildingIcon,
  DatabaseIcon,
  GitBranchIcon,
  LanguageIcon,
  LayoutIcon,
} from '@najimu/icons/preact';
import { organizationJa } from '@najimu/organization/preact';
import {
  AppLayout,
  BottomNav,
  Button,
  ButtonLink,
  ja,
  NavList,
  Notice,
  UiProvider,
} from '@najimu/ui/preact';
import { useMemo } from 'preact/hooks';

import { Boards } from './boards';
import { Flows } from './flows';
import { People } from './people';
import { linkTo, useRoute } from './route';
import type { Store } from './store';
import { Tables } from './tableList';
import { library as libraryOf, tablesOf } from './tables';
import { useKept, type Loaded } from './useKept';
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
function Pages({ store, loaded }: AppProps) {
  const kept = useKept(store, loaded);
  const [route, go] = useRoute();
  const { part } = route;
  const { database, rows, organization } = kept;
  const tables = useMemo(() => tablesOf(database), [database]);
  const library = useMemo(
    () => libraryOf(tables, rows, organization),
    [tables, rows, organization],
  );
  const given = { kept, tables, library, route, go };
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
        <ButtonLink
          quiet
          href={lang === 'ja' ? '?lang=en' : '?lang=ja'}
          lang={lang === 'ja' ? 'en' : 'ja'}
        >
          <LanguageIcon />
          {say('日本語', 'English')}
        </ButtonLink>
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
