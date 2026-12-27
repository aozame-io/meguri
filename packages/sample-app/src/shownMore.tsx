/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What a part that shows the database can do besides. It works without any of it. */
import { Button, Choice } from '@najimu/ui/preact';

import { OneOf } from './oneOf';
import type { ShownSettingsProps } from './shownSettings';
import { askedBy, groupsIn, groupsOf, hiddenIn, named } from './summary';
import type { Table } from './tables';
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
export function ShownMore(props: ShownSettingsProps) {
  const { kind, data, tables, library, onChange } = props;
  const { table, where, is } = askedBy(data, tables);
  return (
    <>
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
