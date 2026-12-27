/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What a part shows of the database: from which table, and how it is counted. */
import type { StepData } from 'meguri/preact';

import { OneOf } from './oneOf';
import { askedBy, groupsOf, numbersOf } from './summary';
import type { Field, Table } from './tables';
import { CHOOSE, say } from './words';

const named = (fields: readonly Field[]) => fields.map(({ id, title }) => [id, title] as const);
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

type Props = {
  kind: string;
  data: StepData;
  tables: readonly Table[];
  onChange: (data: Readonly<Record<string, string>>) => void;
};
export function ShownSettings({ kind, data, tables, onChange }: Props) {
  const { table, way, of, by } = askedBy(data, tables);
  return (
    <>
      <OneOf
        label={say('Table', 'テーブル')}
        value={table?.id ?? ''}
        options={[['', CHOOSE], ...tables.map(({ id, title }) => [id, title] as const)]}
        // The fields of another table are others
        onChoose={(id) => onChange({ table: id, of: '', by: '' })}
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
