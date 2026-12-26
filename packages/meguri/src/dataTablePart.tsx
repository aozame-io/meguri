/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor } from '@meguri-dev/core';

import { ArrowDownIcon, ArrowUpIcon, PlusIcon, TrashIcon } from '#icons';
import { useId } from '#jsx';
import { Button, Choice, Tool, ToolButton } from '#najimu-ui';

import { ChooseRow, TextRow } from './fields';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type DataTableProps = { editor: Editor; commands: Commands; words: DiagramWords };
type Chosen = NonNullable<ReturnType<Commands['dataTable']>>;

/** Offered while a type is typed. Any other one can be typed as well. */
const TYPES = [
  'bigint',
  'int',
  'smallint',
  'decimal(10, 2)',
  'double',
  'varchar(255)',
  'text',
  'boolean',
  'date',
  'timestamp',
  'uuid',
  'json',
];
const KEYS = ['PK', 'NN', 'UK', 'FK', 'IX'] as const;
const ON_DELETES = ['', 'CASCADE', 'SET NULL', 'RESTRICT'] as const;

function ColumnRows({ commands, words, chosen }: DataTableProps & { chosen: Chosen }) {
  const types = useId();
  const { table, column, refersTo, onDelete, tables } = chosen;
  if (column === undefined) return null;
  const { keys, name, type, standard = '', note = '' } = column;
  return (
    <section className={s['part']} aria-label={words.dataColumn}>
      <div className={s['head']}>
        <h3 className={s['title']}>{words.dataColumn}</h3>
        <span className={s['tools']}>
          <ToolButton
            icon={<ArrowUpIcon />}
            label={words.dataMoves.up}
            disabled={!commands.canMoveColumn(-1)}
            onClick={() => commands.moveColumn(-1)}
          />
          <ToolButton
            icon={<ArrowDownIcon />}
            label={words.dataMoves.down}
            disabled={!commands.canMoveColumn(1)}
            onClick={() => commands.moveColumn(1)}
          />
          <ToolButton
            icon={<TrashIcon />}
            label={words.dataMoves.remove}
            disabled={table.columns.length < 2}
            onClick={() => commands.removeColumn()}
          />
        </span>
      </div>
      <TextRow
        label={words.tableName}
        value={name}
        onChange={(to) => commands.changeColumn({ name: to })}
      />
      <TextRow
        label={words.dataType}
        value={type}
        list={types}
        mayBeEmpty
        onChange={(to) => commands.changeColumn({ type: to })}
      />
      <datalist id={types}>
        {TYPES.map((one) => (
          <option key={one}>{one}</option>
        ))}
      </datalist>
      <div className={s['checks']}>
        {KEYS.map((key) => (
          <Choice
            key={key}
            type="checkbox"
            checked={keys.includes(key)}
            onChange={(on: boolean) => commands.keyColumn(key, on)}
          >
            {words.dataKeys[key]}
          </Choice>
        ))}
      </div>
      <TextRow
        label={words.dataStandard}
        value={standard}
        mayBeEmpty
        onChange={(to) => commands.changeColumn({ standard: to })}
      />
      <TextRow
        label={words.tableNote}
        value={note}
        mayBeEmpty
        onChange={(to) => commands.changeColumn({ note: to })}
      />
      <ChooseRow
        label={words.refersTo}
        value={refersTo ?? ''}
        options={[['', words.noTable], ...tables.map((one) => [one.id, one.name] as const)]}
        onChange={(id) => commands.referTo(id === '' ? undefined : id)}
      />
      {refersTo === undefined ? null : (
        <ChooseRow
          label={words.onDelete}
          value={onDelete}
          options={[
            ...ON_DELETES.map((what) => [what, words.onDeletes[what]] as const),
            // Another one from a file stays until it is changed
            ...(ON_DELETES.some((what) => what === onDelete)
              ? []
              : [[onDelete, onDelete] as const]),
          ]}
          onChange={(what) => commands.setOnDelete(what)}
        />
      )}
    </section>
  );
}

/** The chosen table of a database with its columns, and what is known of the one that is chosen. */
export function DataTablePart(props: DataTableProps) {
  const { editor, commands, words } = props;
  const chosen = commands.dataTable();
  if (chosen === undefined) return null;
  const { table, column, tables } = chosen;
  const parents = tables.filter(({ columns }) => columns.some(({ keys }) => keys.includes('PK')));
  return (
    <>
      <section key={table.id} className={s['part']} aria-label={words.dataTable}>
        <h3 className={s['title']}>{words.dataTable}</h3>
        <TextRow
          label={words.tableName}
          value={table.name}
          onChange={(name) => commands.nameTable({ name })}
        />
        <TextRow
          label={words.tableNote}
          value={table.note ?? ''}
          mayBeEmpty
          onChange={(note) => commands.nameTable({ note })}
        />
        <ul className={s['layers']} aria-label={words.dataColumns}>
          {table.columns.map(({ id, name, type, keys }) => (
            <li key={id} className={s['layer']}>
              <Tool
                className={s['layer-name']}
                aria-current={id === column?.id ? 'true' : undefined}
                onClick={() => editor.select([id])}
              >
                {[keys.join(', '), name, type].filter((part) => part !== '').join(' ')}
              </Tool>
            </li>
          ))}
        </ul>
        <Button size="s" onClick={() => commands.addColumn()}>
          <PlusIcon />
          {words.addDataColumn}
        </Button>
        {parents.length === 0 ? null : (
          <ChooseRow
            label={words.addReference}
            value=""
            options={[['', words.noTable], ...parents.map((one) => [one.id, one.name] as const)]}
            onChange={(id) => commands.addReference(id)}
          />
        )}
      </section>
      {column === undefined ? null : <ColumnRows key={column.id} {...props} chosen={chosen} />}
    </>
  );
}

/** What is not yet right in the tables of the page. A press goes there. */
export function DataProblems({ editor, commands, words }: DataTableProps) {
  const all = commands.databaseProblems();
  if (all.length === 0) return null;
  return (
    <section className={s['part']} aria-label={words.dataProblems}>
      <h3 className={s['title']}>{words.dataProblems}</h3>
      <ul className={s['problems']}>
        {all.map(({ kind, id, names: [table = '', column = ''] }) => (
          <li key={`${kind} ${id}`}>
            <Tool
              className={s['problem']}
              onClick={() => {
                editor.select([id]);
                commands.show();
              }}
            >
              {words.dataProblem[kind](table, column)}
            </Tool>
          </li>
        ))}
      </ul>
    </section>
  );
}
