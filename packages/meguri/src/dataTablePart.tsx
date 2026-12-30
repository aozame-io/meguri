/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { type Commands, type Editor, ThingId, sure } from '@meguri-dev/core';

import { ArrowDownIcon, ArrowUpIcon, PlusIcon, TrashIcon } from '#icons';
import { Button, Choice, Heading, Tool, ToolButton } from '#najimu-ui';

import { StandardRow, TypeRows } from './columnRows';
import { ChooseRow, TextRow } from './fields';
import { titleOf } from './titleOf';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type DataTableProps = { editor: Editor; commands: Commands; words: DiagramWords };
type Chosen = NonNullable<ReturnType<Commands['dataTable']>>;

const KEYS = ['PK', 'NN', 'UK', 'FK', 'IX'] as const;
const ON_DELETES = ['', 'CASCADE', 'SET NULL', 'RESTRICT'] as const;

export function OnDeleteRow({
  commands,
  words,
  onDelete,
}: Omit<DataTableProps, 'editor'> & { onDelete: string }) {
  return (
    <ChooseRow
      label={words.onDelete}
      value={onDelete}
      options={[
        ...ON_DELETES.map((what) => [what, words.onDeletes[what]] as const),
        // Another one from a file stays until it is changed
        ...(ON_DELETES.some((what) => what === onDelete) ? [] : [[onDelete, onDelete] as const]),
      ]}
      onChange={(what) => commands.setOnDelete(what)}
    />
  );
}

function ColumnRows({ commands, words, chosen }: DataTableProps & { chosen: Chosen }) {
  const { table, column, refersTo, onDelete, tables } = chosen;
  if (column === undefined) return null;
  const { keys, name, type, standard = '', note = '' } = column;
  return (
    <section className={s['part']} aria-label={words.dataColumn}>
      <div className={s['head']}>
        <Heading level={3} className={s['title']}>
          {words.dataColumn}
        </Heading>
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
      <TypeRows commands={commands} words={words} type={type} standard={standard} />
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
      <StandardRow
        commands={commands}
        words={words}
        type={type}
        standard={standard}
        isKey={keys.includes('PK')}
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
        options={[
          ['', words.noTable] as const,
          ...tables.map((one) => [one.id, titleOf(one)] as const),
        ]}
        onChange={(id) => commands.referTo(id === '' ? undefined : id)}
      />
      {refersTo === undefined ? null : (
        <OnDeleteRow commands={commands} words={words} onDelete={onDelete} />
      )}
    </section>
  );
}

/** The chosen table, and its columns to choose from. */
function TableRows({ editor, commands, words, chosen }: DataTableProps & { chosen: Chosen }) {
  const { table, column, tables } = chosen;
  const parents = tables.filter(({ columns }) => columns.some(({ keys }) => keys.includes('PK')));
  return (
    <section className={s['part']} aria-label={words.dataTable}>
      <Heading level={3} className={s['title']}>
        {words.dataTable}
      </Heading>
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
          options={[
            ['', words.noTable] as const,
            ...parents.map((one): [string, string] => [one.id, titleOf(one)]),
          ]}
          onChange={(id) => commands.addReference(sure(ThingId, id))}
        />
      )}
    </section>
  );
}
/** The chosen table of a database with its columns, and what is known of the one that is chosen. */
export function DataTablePart(props: DataTableProps) {
  const chosen = props.commands.dataTable();
  if (chosen === undefined) return null;
  const { table, column } = chosen;
  return (
    <>
      <TableRows key={table.id} {...props} chosen={chosen} />
      {column === undefined ? null : <ColumnRows key={column.id} {...props} chosen={chosen} />}
    </>
  );
}

/** All tables of the page, wherever they stand. A press goes to one, and to its columns in the panel. */
export function DataTableList({ editor, commands, words }: DataTableProps) {
  const all = commands.dataTables();
  if (all.length === 0) return null;
  return (
    <section className={s['part']} aria-label={words.dataTableList}>
      <Heading level={3} className={s['title']}>
        {words.dataTableList}
      </Heading>
      <ul className={s['layers']}>
        {all.map((table) => (
          <li key={table.id} className={s['layer']}>
            <Tool
              className={s['layer-name']}
              onClick={() => {
                editor.select([table.id]);
                commands.show();
              }}
            >
              {titleOf(table)}
            </Tool>
          </li>
        ))}
      </ul>
      {editor.state().fixed ? null : (
        <Button size="s" onClick={() => commands.addTable()}>
          <PlusIcon />
          {words.addTable}
        </Button>
      )}
    </section>
  );
}

/** What is not yet right in the tables of the page. A press goes there. */
export function DataProblems({ editor, commands, words }: DataTableProps) {
  const all = commands.databaseProblems();
  if (all.length === 0) return null;
  return (
    <section className={s['part']} aria-label={words.dataProblems}>
      <Heading level={3} className={s['title']}>
        {words.dataProblems}
      </Heading>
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
