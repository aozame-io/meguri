/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What a table asks for, as a list to change. The same is drawn in the ER diagram. */
import { Button, Choice, FormField, Select } from '@najimu/ui/preact';

import {
  freeTitle,
  kindOf,
  kindsFor,
  withChange,
  withField,
  withoutField,
  withTitle,
} from './design';
import { Removing } from './listing';
import { NameField } from './named';
import type { Field, Table } from './tables';
import type { Kept } from './useKept';
import { say } from './words';

type Props = {
  table: Table;
  tables: readonly Table[];
  kept: Pick<Kept, 'database' | 'changeDatabase'>;
};

function One({ field, table, tables, kept }: Props & { field: Field }) {
  const { id, title, isNumbered, isRequired, isKey } = field;
  const change = (next: Parameters<typeof withChange>[2]): void =>
    kept.changeDatabase(withChange(kept.database, id, next));
  const isHeld = tables.some(({ fields }) => fields.some(({ refers }) => refers?.field === id));
  return (
    <li className="fields" aria-label={title}>
      <FormField label={say('Name', '名前')}>
        {(control) => (
          <NameField {...control} value={title} onName={(name) => change({ title: name })} />
        )}
      </FormField>
      <FormField label={say('Kind', '種類')}>
        {(control) =>
          isNumbered ? (
            <Select {...control} disabled>
              <option>{say('Number of the row', '自動の番号')}</option>
            </Select>
          ) : (
            <Select
              {...control}
              value={kindOf(field)}
              onChange={(event) => change({ kind: event.currentTarget.value })}
            >
              {kindsFor(tables).map((kind) => (
                <option key={kind.id} value={kind.id}>
                  {kind.title}
                </option>
              ))}
            </Select>
          )
        }
      </FormField>
      {!isKey && (
        <>
          <Choice
            type="checkbox"
            checked={isRequired}
            onChange={() => change({ isRequired: !isRequired })}
          >
            {say('Required', '必須')}
          </Choice>
          <Removing
            name={title}
            isHeld={isHeld || table.fields.length < 2}
            says={say(
              'What was filled in there can no longer be seen.',
              'この項目に入力したデータも見られなくなります。',
            )}
            onRemove={() => kept.changeDatabase(withoutField(kept.database, id))}
          />
        </>
      )}
    </li>
  );
}

export function Fields(props: Props) {
  const { table, kept } = props;
  return (
    <>
      <div className="fields">
        <FormField label={say('Name of the table', 'テーブルの名前')}>
          {(control) => (
            <NameField
              {...control}
              value={table.title}
              onName={(name) => kept.changeDatabase(withTitle(kept.database, table.id, name))}
            />
          )}
        </FormField>
      </div>
      <ul className="columns" aria-label={say('Fields', '項目')}>
        {table.fields.map((field) => (
          <One key={field.id} {...props} field={field} />
        ))}
      </ul>
      <div>
        <Button
          onClick={() => {
            const title = freeTitle(say('New field', '新しい項目'), table.fields);
            const { database } = withField(kept.database, { table: table.id, kind: 'text', title });
            kept.changeDatabase(database);
          }}
        >
          {say('Add a field', '項目を追加')}
        </Button>
      </div>
    </>
  );
}
