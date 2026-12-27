/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What a part shows of the database: from which table, and how it is counted. */
import { Button, Choice } from '@najimu/ui/preact';
import type { StepData } from 'meguri/preact';

import { BOARDS, RUNS } from './form';
import { OneOf } from './oneOf';
import type { PartProps } from './part';
import { WHICH, WHOSE } from './state';
import { askedBy, groupsIn, groupsOf, hiddenIn, numbersOf } from './summary';
import type { Field, Table } from './tables';
import type { Board, Flow } from './useKept';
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

const ALL = say('Show all', 'すべて表示');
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
function RowsSettings({
  table,
  data,
  tables,
  boards,
  onBoard,
  go,
  onChange,
}: ShownSettingsProps & { table: Table }) {
  const { shows, sort, isDown } = askedBy(data, tables);
  const { opens = '' } = data;
  const hidden = hiddenIn(data);
  return (
    <>
      <fieldset>
        <legend>{say('What is seen', '表示する項目')}</legend>
        {table.fields.map(({ id, title }) => {
          const isSeen = !hidden.includes(id);
          const isOnly = isSeen && shows.length === 1;
          return (
            <Choice
              key={id}
              type="checkbox"
              checked={isSeen}
              // Without any of them there would be nothing to see
              disabled={isOnly}
              onChange={() =>
                onChange({
                  hides: (isSeen ? [...hidden, id] : hidden.filter((one) => one !== id)).join(' '),
                })
              }
            >
              {title}
            </Choice>
          );
        })}
      </fieldset>
      <OneOf
        label={say('Sorted by', '並べ替える項目')}
        value={sort?.id ?? ''}
        options={[['', say('The newest first', '新しく入った順')], ...named(table.fields)]}
        onChoose={(id) => onChange({ sort: id })}
      />
      {sort !== undefined && (
        <Choice
          type="checkbox"
          checked={isDown}
          onChange={() => onChange({ down: isDown ? undefined : 'true' })}
        >
          {say('The largest first', '大きい順')}
        </Choice>
      )}
      <OneOf
        label={say('Board that a press on a row opens', '1 件を押したときに開くボード')}
        value={opens}
        options={[
          ['', say('None', 'なし')],
          ...Object.entries(boards).map(([id, { name }]) => [id, name] as const),
        ]}
        onChoose={(id) => onChange({ opens: id })}
      />
      {Object.hasOwn(boards, opens) ? (
        <Button onClick={() => go({ part: 'board', id: opens, view: 'edit' })}>
          {say('Edit that board', 'そのボードを編集')}
        </Button>
      ) : (
        <Button onClick={() => onChange({ opens: onBoard(table) })}>
          {say('Make a board for one row', '1 件を見せるボードを作る')}
        </Button>
      )}
    </>
  );
}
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
  const { kind, data, tables, library, onChange } = props;
  const { table, way, of, by, where, is } = askedBy(data, tables);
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
      {table !== undefined && kind === 'rows' && <RowsSettings {...props} table={table} />}
      {table !== undefined && (
        <OneOf
          label={say('Only some rows, by', '絞り込む項目')}
          value={where?.id ?? ''}
          options={[['', ALL], ...named(groupsOf(table))]}
          onChoose={(id) => {
            const field = table.fields.find((one) => one.id === id);
            const [first = ['']] = field === undefined ? [] : groupsIn(table, field, library);
            onChange({ where: id, is: first[0] });
          }}
        />
      )}
      {table !== undefined && where !== undefined && (
        <OneOf
          label={say('Those with', '表示する値')}
          value={is}
          options={groupsIn(table, where, library)}
          onChoose={(next) => onChange({ is: next })}
        />
      )}
    </>
  );
}
