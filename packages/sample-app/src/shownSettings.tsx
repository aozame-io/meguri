/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What a part shows of the database: from which table, and how it is counted. */
import type { StepData } from 'meguri/preact';

import { isOfApp } from './appTables';
import { asideIn, isCards, isList, LISTS, TREE } from './form';
import { OneOf } from './oneOf';
import type { PartProps } from './part';
import type { Organization } from './store';
import { askedBy, groupsOf, insidesOf, named, numbersOf, upIn } from './summary';
import type { Table } from './tables';
import type { Board } from './useKept';
import { ALL } from './user';
import { Who } from './who';
import { CHOOSE, say } from './words';

const LOOK_NAMES = [
  ['column', say('Columns', '縦の棒')],
  ['bar', say('Bars', '横の棒')],
  ['line', say('Line', '折れ線')],
  ['pie', say('Circle', '円')],
] as const;
const WAY_NAMES = [
  ['count', say('How many rows', '件数')],
  ['sum', say('Sum', '合計')],
  ['average', say('Average', '平均')],
] as const;

/** What belongs to a table is gone with it. */
const NONE = Object.fromEntries(
  [
    'only',
    'of',
    'by',
    'where',
    'is',
    'also',
    'alsoIs',
    'sort',
    'down',
    'hides',
    'opens',
    'edits',
    'inside',
  ].map((key) => [key, undefined]),
);

export type ShownSettingsProps = Pick<PartProps, 'go' | 'library'> & {
  kind: string;
  data: StepData;
  tables: readonly Table[];
  onChange: (data: Readonly<Record<string, string | undefined>>) => void;
  /** The same as a part of another kind. */
  onKind: (kind: string) => void;
  boards: Readonly<Record<string, Board>>;
  organization: Organization;
  /** Makes a board that shows one row. Returns its id. */
  onBoard: (table: Table) => string;
};
/** Who may add, change and delete rows on this board. */
const NAMED = 'named';
function Editing({ data, organization, onChange }: ShownSettingsProps) {
  const { edits = '' } = data;
  const [first] = organization.members;
  const kind = edits === '' || edits === ALL ? edits : NAMED;
  return (
    <>
      <OneOf
        label={say('Who can add and change rows here', 'ここで追加・変更できる人')}
        value={kind}
        options={[
          ['', say('Nobody: it is only looked at', 'なし（見るだけ）')],
          [ALL, say('Everybody', '全員')],
          ...(first === undefined && kind !== NAMED
            ? []
            : ([[NAMED, say('A person, a unit or a title', '人・部署・役職で決める')]] as const)),
        ]}
        onChoose={(next) =>
          onChange({ edits: next === NAMED ? (first?.title ?? first?.name ?? '') : next })
        }
      />
      {kind === NAMED && (
        <Who
          label={say('Whom', '追加・変更できる人・部署・役職')}
          organization={organization}
          value={edits}
          onChange={(name) => onChange({ edits: name })}
        />
      )}
    </>
  );
}
export function ShownSettings(props: ShownSettingsProps) {
  const { kind, data, tables, library, onChange, onKind } = props;
  const { table, way, of, by } = askedBy(data, tables);
  // Only a table that refers to itself makes a tree
  const known = kind === TREE ? tables.filter((one) => upIn(one) !== undefined) : tables;
  return (
    <>
      {isList(kind) && (
        <OneOf label={say('Shown as', '見せ方')} value={kind} options={LISTS} onChoose={onKind} />
      )}
      <OneOf
        label={say('Table', 'テーブル')}
        value={table?.id ?? ''}
        options={[
          ['', CHOOSE],
          ...known.map(
            ({ id, title }) =>
              [
                id,
                isOfApp(id) ? say(`${title} (of this app)`, `${title}（アプリのデータ）`) : title,
              ] as const,
          ),
        ]}
        // The fields of another table are others
        onChoose={(id) => {
          const next = tables.find((one) => one.id === id);
          // A card is there to be read at a glance: the rest is chosen under “What is seen”
          const hides = isCards(kind) && next !== undefined ? asideIn(next) : undefined;
          const { shows } = askedBy({ table: id, hides: hides ?? '' }, tables);
          onChange({ ...NONE, table: id, hides: shows.length === 0 ? undefined : hides });
        }}
      />
      {table !== undefined && isList(kind) && library.canChange(table.id) && <Editing {...props} />}
      {table !== undefined && kind === TREE && (
        <OneOf
          label={say('What is in each box', '中に並べるデータ')}
          value={data['inside'] ?? ''}
          options={[
            ['', say('Nothing', 'なし')],
            ...insidesOf(table, library.sources).map(
              ({ table: other, field }) =>
                [
                  field.id,
                  say(`${other.title} (${field.title})`, `${other.title}（${field.title}）`),
                ] as const,
            ),
          ]}
          onChoose={(inside) => onChange({ inside })}
        />
      )}
      {table !== undefined && !isList(kind) && kind !== TREE && (
        <>
          <OneOf
            label={say('What is counted', '何を数えるか')}
            value={way}
            options={numbersOf(table).length === 0 ? WAY_NAMES.slice(0, 1) : WAY_NAMES}
            onChoose={(next) =>
              onChange({ way: next, of: of?.id ?? numbersOf(table)[0]?.id ?? '' })
            }
          />
          {way !== 'count' && (
            <OneOf
              label={say('Of which number', 'どの数の')}
              value={of?.id ?? ''}
              options={[['', CHOOSE], ...named(numbersOf(table))]}
              onChoose={(id) => onChange({ of: id })}
            />
          )}
        </>
      )}
      {table !== undefined && kind === 'chart' && (
        <>
          <OneOf
            label={say('By what', '何ごとに分けるか')}
            value={by?.id ?? ''}
            options={[['', CHOOSE], ...named(groupsOf(table))]}
            onChoose={(id) => onChange({ by: id })}
          />
          <OneOf
            label={say('Kind of chart', 'グラフの種類')}
            value={data['as'] ?? 'column'}
            options={LOOK_NAMES}
            onChoose={(as) => onChange({ as })}
          />
        </>
      )}
    </>
  );
}
