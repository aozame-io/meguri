/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What a step of a flow writes in the DB: in which table, and into which of its columns what. Who makes the flow says all of it. */
import { CloseIcon } from '@najimu/icons/preact';
import { Button, Fieldset, FormField, Muted, TextField } from '@najimu/ui/preact';
import type { StepData } from 'meguri/preact';
import { useState } from 'preact/hooks';

import type { Asked } from './flow';
import { OneOf } from './oneOf';
import type { PartProps } from './part';
import { EMPTY, FIELD, PRESSER, setsIn, TODAY, withSets, type Sets } from './sets';
import type { Organization } from './store';
import { askedOf, OPEN_ROW, type Field, type Library } from './tables';
import { peopleOf } from './user';
import { WAIT } from './waits';
import { Who } from './who';
import { CHOOSE, NO, say, YES } from './words';

/** The two ways to say it here, instead of taking what is only known when the button is pressed. */
const [FIXED, NAMED] = ['fixed', 'named'] as const;
type Known = {
  /** What the flow knows of: the fields of the boards that begin it, and those of the row that is open there. */
  known: readonly Asked[];
  library: Library;
  organization: Organization;
};

function Fixed({ column, value, library, onChange }: SettingProps) {
  const label = say('Value', '値');
  const { asks } = column;
  if (column.asks === 'row' || column.asks === 'yesNo') {
    const choices =
      column.asks === 'row'
        ? library.choicesOf(column).map((one) => [one.value, one.title] as const)
        : ([
            ['true', YES],
            ['false', NO],
          ] as const);
    return (
      <OneOf label={label} value={value} options={[['', CHOOSE], ...choices]} onChoose={onChange} />
    );
  }
  return (
    <FormField label={label}>
      {(control) => {
        const own = {
          ...control,
          value,
          onInput: (event: InputEvent & { currentTarget: HTMLInputElement }) =>
            onChange(event.currentTarget.value),
        };
        if (asks === 'number') return <TextField {...own} type="number" />;
        if (asks === 'date') return <TextField {...own} type="date" />;
        if (asks === 'time') return <TextField {...own} type="datetime-local" />;
        return <TextField {...own} />;
      }}
    </FormField>
  );
}
type SettingProps = Known & {
  column: Field;
  value: string;
  onChange: (value: string) => void;
};
/** One column, and what comes there. */
function Setting({ onRemove, ...props }: SettingProps & { onRemove: () => void }) {
  const { column, value, known, organization, onChange } = props;
  const { asks, title } = column;
  const isText = asks === 'text' || asks === 'long';
  const [isNamed, setIsNamed] = useState(
    isText && value !== '' && peopleOf(organization, value).length > 0,
  );
  const isTaken =
    [EMPTY, PRESSER, TODAY, OPEN_ROW].some((one) => one === value) || value.startsWith(FIELD);
  const source = isTaken ? value : isNamed ? NAMED : FIXED;
  const fields = known.map((one) => `${FIELD}${one.title}`);
  return (
    <Fieldset legend={title}>
      <OneOf
        label={say('What comes there', '入れるもの')}
        value={source}
        options={[
          [FIXED, say('Always the same', '決まった値')],
          ...(isText
            ? ([[NAMED, say('A person, a unit or a title', '人・部署・役職')]] as const)
            : []),
          ...(isText || asks === 'row'
            ? ([[PRESSER, say('Who presses the button', 'ボタンを押した人')]] as const)
            : []),
          ...(asks === 'row'
            ? ([
                [OPEN_ROW, say('The row that is open on the board', 'ボードで開いているデータ')],
              ] as const)
            : []),
          ...(asks === 'date' || asks === 'time'
            ? ([[TODAY, say('The day of it', '押した日')]] as const)
            : []),
          [EMPTY, say('Nothing: it is emptied', '空にする')],
          ...[...new Set(isTaken && value.startsWith(FIELD) ? [value, ...fields] : fields)].map(
            (id) => {
              const name = id.slice(FIELD.length);
              return [id, say(`What “${name}” says`, `「${name}」の値`)] as const;
            },
          ),
        ]}
        onChoose={(next) => {
          setIsNamed(next === NAMED);
          onChange(next === FIXED || next === NAMED ? '' : next);
        }}
      />
      {source === FIXED && <Fixed {...props} />}
      {source === NAMED && (
        <Who
          label={say('Whom', 'だれ')}
          organization={organization}
          value={value}
          onChange={onChange}
        />
      )}
      <div>
        <Button
          quiet
          aria-label={say(`Do not write: ${title}`, `書き込みをやめる：${title}`)}
          onClick={onRemove}
        >
          <CloseIcon />
          {say('Do not write it', '書き込みをやめる')}
        </Button>
      </div>
    </Fieldset>
  );
}

type WritingProps = Known & {
  /** The kind of the step: it adds a row, changes one, or waits with it. */
  kind: string;
  data: StepData;
  change: (data: Readonly<Record<string, string>>) => void;
  /** Makes a table for what the boards ask for, and returns its id. */
  onTable: () => string;
  go: PartProps['go'];
};
export function Writing({ kind, data, change, onTable, go, ...known }: WritingProps) {
  const { sources, canChange } = known.library;
  const tables = sources.filter(({ id }) => canChange(id));
  const table = tables.find(({ id }) => id === data['table']);
  const sets = setsIn(data);
  const columns = table === undefined ? [] : askedOf(table);
  const free = columns.filter(({ id }) => sets[id] === undefined);
  const filled = free.filter(({ title }) => known.known.some((field) => field.title === title));
  const names = filled.map(({ title }) => title);
  const told =
    kind === 'save'
      ? say(
          `The others get what stands in the field of the same name on the board: ${names.join(', ') || 'none'}`,
          `下に無い項目には、ボードの同じ名前の項目が入ります（いま入るもの：${names.join('、') || 'なし'}）。`,
        )
      : kind === WAIT
        ? say(
            'While it waits, the row says this. By these values it is known what waits here.',
            '待っているあいだ、データにこう書いておきます。この値で、どこで待っているかを見分けます。',
          )
        : say(
            'It changes the row that is open on the board, or that the flow has just added. What is not named below stays, unless it can be filled in there.',
            'ボードで開いているデータか、このフローで追加したデータを書き換えます。下に無い項目は、ボードで入力した場合だけ変わります。',
          );
  const put = (next: Sets): void => change(withSets(next));
  return (
    <>
      <OneOf
        label={
          kind === 'save'
            ? say('Table to save in', '保存先のテーブル')
            : say('Table whose row is changed', '更新するテーブル')
        }
        value={table?.id ?? ''}
        options={[['', CHOOSE], ...tables.map(({ id, title }) => [id, title] as const)]}
        // The columns of another table are others
        onChoose={(id) => change({ table: id, ...withSets({}) })}
      />
      {table === undefined ? (
        <Button onClick={() => change({ table: onTable() })}>
          {known.known.length > 0
            ? say('Make a table for the board', 'ボードの項目でテーブルを作る')
            : say('Make a table', 'テーブルを作る')}
        </Button>
      ) : (
        <>
          <Muted>{told}</Muted>
          {columns
            .filter(({ id }) => sets[id] !== undefined)
            .map((column) => (
              <Setting
                key={column.id}
                {...known}
                column={column}
                value={sets[column.id] ?? ''}
                onChange={(value) => put({ ...sets, [column.id]: value })}
                onRemove={() =>
                  put(Object.fromEntries(Object.entries(sets).filter(([id]) => id !== column.id)))
                }
              />
            ))}
          {free.length > 0 && (
            <OneOf
              label={say('Write in another column', '書き込む項目を追加')}
              value=""
              options={[['', CHOOSE], ...free.map(({ id, title }) => [id, title] as const)]}
              onChoose={(id) => put({ ...sets, [id]: '' })}
            />
          )}
          <Button onClick={() => go({ part: 'database', id: table.id, view: 'edit' })}>
            {say('Open the table', 'このテーブルを開く')}
          </Button>
        </>
      )}
    </>
  );
}
