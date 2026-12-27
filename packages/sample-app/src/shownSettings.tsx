/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What a part shows of the database: from which table, and how it is counted. */
import type { StepData } from 'meguri/preact';

import { BOARDS, RUNS } from './form';
import { OneOf } from './oneOf';
import type { PartProps } from './part';
import { WHICH, WHOSE } from './state';
import { askedBy, groupsOf, named, numbersOf } from './summary';
import type { Table } from './tables';
import type { Board, Flow } from './useKept';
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
  ['of', 'by', 'where', 'is', 'sort', 'down', 'hides', 'opens'].map((key) => [key, undefined]),
);

export type ShownSettingsProps = Pick<PartProps, 'go' | 'library'> & {
  kind: string;
  data: StepData;
  tables: readonly Table[];
  onChange: (data: Readonly<Record<string, string | undefined>>) => void;
  boards: Readonly<Record<string, Board>>;
  flows: Readonly<Record<string, Flow>>;
  /** Makes a board that shows one row. Returns its id. */
  onBoard: (table: Table) => string;
};
/** What goes through the flows has no table. */
function RunsSettings({ data, flows, onChange }: ShownSettingsProps) {
  return (
    <>
      <OneOf
        label={say('Which are shown', '表示するもの')}
        value={data['whose'] ?? ''}
        options={WHOSE}
        onChoose={(whose) => onChange({ whose })}
      />
      <OneOf
        label={say('Flow', 'フロー')}
        value={data['flow'] ?? ''}
        options={[
          ['', say('All flows', 'すべてのフロー')],
          ...Object.entries(flows).map(([id, { name }]) => [id, name] as const),
        ]}
        onChoose={(flow) => onChange({ flow })}
      />
    </>
  );
}
export function ShownSettings(props: ShownSettingsProps) {
  const { kind, data, tables, onChange } = props;
  const { table, way, of, by } = askedBy(data, tables);
  if (kind === RUNS) return <RunsSettings {...props} />;
  if (kind === BOARDS)
    return (
      <OneOf
        label={say('Which are shown', '表示するもの')}
        value={data['which'] ?? ''}
        options={WHICH}
        onChoose={(which) => onChange({ which })}
      />
    );
  return (
    <>
      <OneOf
        label={say('Table', 'テーブル')}
        value={table?.id ?? ''}
        options={[['', CHOOSE], ...tables.map(({ id, title }) => [id, title] as const)]}
        // The fields of another table are others
        onChoose={(id) => onChange({ table: id, ...NONE })}
      />
      {table !== undefined && kind !== 'rows' && (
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
