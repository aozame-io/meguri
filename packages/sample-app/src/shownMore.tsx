/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What a part that shows the database can do besides. It works without any of it. */
import { Button, Choice, Fieldset } from '@najimu/ui/preact';

import { isOfApp } from './appTables';
import { isList } from './form';
import { OneOf } from './oneOf';
import type { ShownSettingsProps } from './shownSettings';
import { askedBy, groupsIn, groupsOf, hiddenIn, named } from './summary';
import type { Field, Table } from './tables';
import { say } from './words';

const ALL = say('Show all', 'すべて表示');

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
      <Fieldset legend={say('What is seen', '表示する項目')}>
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
      </Fieldset>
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
      {/* What the app itself keeps opens on its own page */}
      {!isOfApp(table.id) && (
        <>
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
      )}
    </>
  );
}
/** With more rows than that, nobody finds one among them. Then a column to go by is better. */
const MOST = 30;
/** Rows one by one, whatever is in them. */
function Choosing({
  table,
  only,
  library,
  onChange,
}: Pick<ShownSettingsProps, 'library' | 'onChange'> & {
  table: Table;
  only: readonly string[] | undefined;
}) {
  const rows = library.rowsOf(table.id).toReversed();
  if (only === undefined && rows.length > MOST) return null;
  // Those that are gone since are left out with the next choice
  const ids = rows.map(({ id }) => id).filter((id) => only?.includes(id) !== false);
  return (
    <>
      <OneOf
        label={say('Which rows', '並べるデータ')}
        value={only === undefined ? '' : 'only'}
        options={[
          ['', say('All, also those to come', 'すべて（あとから増えたものも）')],
          ['only', say('Only those chosen here', 'ここで選んだものだけ')],
        ]}
        onChoose={(next) => onChange({ only: next === '' ? undefined : ids.join(' ') })}
      />
      {only !== undefined && (
        <Fieldset legend={say('Shown', '並べるもの')}>
          {rows.map((row) => {
            const isChosen = only.includes(row.id);
            return (
              <Choice
                key={row.id}
                type="checkbox"
                checked={isChosen}
                onChange={() =>
                  onChange({
                    only: (isChosen ? ids.filter((id) => id !== row.id) : [...ids, row.id]).join(
                      ' ',
                    ),
                  })
                }
              >
                {library.calledOf(table, row)}
              </Choice>
            );
          })}
        </Fieldset>
      )}
    </>
  );
}
/** Only the rows with one value in one of the columns. */
function Picking({
  table,
  library,
  label,
  by,
  is,
  onChoose,
}: Pick<ShownSettingsProps, 'library'> & {
  table: Table;
  label: string;
  by: Field | undefined;
  is: string;
  onChoose: (by: string, is: string | undefined) => void;
}) {
  return (
    <>
      <OneOf
        label={label}
        value={by?.id ?? ''}
        options={[['', ALL], ...named(groupsOf(table))]}
        onChoose={(id) => {
          const field = table.fields.find((one) => one.id === id);
          const [first = ['']] = field === undefined ? [] : groupsIn(table, field, library);
          onChoose(id, first[0]);
        }}
      />
      {by !== undefined && (
        <OneOf
          label={say(`${by.title}: those with`, `「${by.title}」がこの値のものだけ`)}
          value={is}
          options={groupsIn(table, by, library)}
          onChoose={(next) => onChoose(by.id, next)}
        />
      )}
    </>
  );
}
export function ShownMore(props: ShownSettingsProps) {
  const { kind, data, tables, library, onChange } = props;
  const { table, only, where, is, also, alsoIs } = askedBy(data, tables);
  if (table === undefined) return null;
  return (
    <>
      {isList(kind) && (
        <>
          <Choosing table={table} only={only} library={library} onChange={onChange} />
          <RowsSettings {...props} table={table} />
        </>
      )}
      <Picking
        table={table}
        library={library}
        label={say('Only some rows, by', '絞り込む項目')}
        by={where}
        is={is}
        onChoose={(id, next) =>
          onChange({
            where: id,
            is: next,
            // Without the first there is no second one
            ...(id === '' && { also: undefined, alsoIs: undefined }),
          })
        }
      />
      {where !== undefined && (
        <Picking
          table={table}
          library={library}
          label={say('And by', 'さらに絞り込む項目')}
          by={also}
          is={alsoIs}
          onChoose={(id, next) => onChange({ also: id, alsoIs: next })}
        />
      )}
    </>
  );
}
