/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What a table asks for, as a list to change. The same is drawn in the ER diagram. */
import { PlusIcon } from '@najimu/icons/preact';
import { Button, Card, Choice, Select } from '@najimu/ui/preact';
import type { Diagram } from 'meguri/preact';

import {
  choicesFor,
  freeTitle,
  kindOf,
  KINDS_TO_FILL,
  type KindOf,
  withChange,
  withField,
  withoutField,
} from './design';
import { Removing } from './more';
import { NameField } from './named';
import type { Field, Table } from './tables';
import type { Kept } from './useKept';
import { NAME, say } from './words';

type Props = {
  table: Table;
  tables: readonly Table[];
  /** They are changed in a draft. */
  kept: Pick<Kept, 'database' | 'draft' | 'changeDraft'>;
};
const draftOf = ({ draft, database }: Props['kept']): Diagram => draft ?? database;
const KIND = say('Kind', '種類');
const REQUIRED = say('Required', '必須');

function Kinds({ label, all }: { label: string; all: readonly KindOf[] }) {
  return (
    <optgroup label={label}>
      {all.map(({ id, title }) => (
        <option key={id} value={id}>
          {title}
        </option>
      ))}
    </optgroup>
  );
}

function One({ field, table, tables, kept }: Props & { field: Field }) {
  const { id, title, isNumbered, isRequired, isKey } = field;
  const change = (next: Parameters<typeof withChange>[2]): void =>
    kept.changeDraft(withChange(draftOf(kept), id, next));
  const isHeld = tables.some(({ fields }) => fields.some(({ refers }) => refers?.field === id));
  return (
    <li aria-label={title}>
      <NameField
        aria-label={`${NAME}: ${title}`}
        value={title}
        onName={(name) => change({ title: name })}
      />
      {isNumbered ? (
        <Select aria-label={`${KIND}: ${title}`} disabled>
          <option>{say('Number of the row', '自動の番号')}</option>
        </Select>
      ) : (
        <Select
          aria-label={`${KIND}: ${title}`}
          value={kindOf(field)}
          onChange={(event) => change({ kind: event.currentTarget.value })}
        >
          <Kinds label={say('To fill in', '入力する')} all={KINDS_TO_FILL} />
          <Kinds label={say('A row of a table', 'テーブルから選ぶ')} all={choicesFor(tables)} />
        </Select>
      )}
      {!isKey && (
        <>
          <Choice
            type="checkbox"
            checked={isRequired}
            onChange={() => change({ isRequired: !isRequired })}
          >
            {REQUIRED}
          </Choice>
          <Removing
            name={title}
            isHeld={isHeld || table.fields.length < 2}
            says={say(
              'What was filled in there can no longer be seen.',
              'この項目に入力したデータも見られなくなります。',
            )}
            onRemove={() => kept.changeDraft(withoutField(draftOf(kept), id))}
          />
        </>
      )}
    </li>
  );
}

export function AddField({ table, kept }: Omit<Props, 'tables'>) {
  return (
    <Button
      // There is one main thing to do: then it is to apply them
      tone={kept.draft === undefined ? 'primary' : 'neutral'}
      onClick={() => {
        const title = freeTitle(say('New field', '新しい項目'), table.fields);
        const { database } = withField(draftOf(kept), { table: table.id, kind: 'text', title });
        kept.changeDraft(database);
      }}
    >
      <PlusIcon />
      {say('Add a field', '項目を追加')}
    </Button>
  );
}
export function Fields(props: Props) {
  return (
    <Card className="listed">
      <ul className="columns" aria-label={say('Fields', '項目')}>
        {props.table.fields.map((field) => (
          <One key={field.id} {...props} field={field} />
        ))}
      </ul>
    </Card>
  );
}
