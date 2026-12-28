/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What is in a table: to look at, to sort, to change and to take away. */
import { PencilIcon, TrashIcon } from '@najimu/icons/preact';
import { Button, Card, ConfirmDialog, DataTable, Empty, Link } from '@najimu/ui/preact';
import { useId, useState } from 'preact/hooks';

import { More } from './more';
import { linkTo } from './route';
import type { Row } from './store';
import { mainOf, nameOf, valueOf, type Library, type Table } from './tables';
import type { Kept } from './useKept';
import { DELETE, EDIT, say } from './words';

type Props = { table: Table; library: Library; kept: Kept; by: string | undefined };
export function Data({ table, library, kept, by }: Props) {
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const dialog = useId();
  const rows = library.rowsOf(table.id);
  const picked = rows.filter(({ id }) => chosen.includes(id));
  const main = mainOf(table.fields);
  const hrefOf = ({ id }: Row): string =>
    linkTo({ part: 'database', id: table.id, view: 'row', more: [id] });
  const remove = (gone: readonly Row[]): void => {
    setChosen([]);
    void kept.removeRows(
      table.id,
      gone.map(({ id }) => id),
      by,
    );
  };
  const columns = table.fields.map((field) => {
    const isNumber = field.asks === 'number';
    const says = (row: Row): string => library.says(field, valueOf(row, field));
    const renderCell = (row: Row) =>
      field === main ? (
        <Link href={hrefOf(row)} aria-label={`${EDIT}: ${nameOf(table, row)}`}>
          {says(row)}
        </Link>
      ) : (
        says(row)
      );
    return {
      id: field.id,
      title: field.title,
      sortable: true,
      nowrap: field.asks !== 'long',
      end: isNumber && !field.isNumbered,
      value: (row: Row) => {
        const value = valueOf(row, field);
        if (value === '') return undefined;
        return isNumber ? Number(value) : says(row);
      },
      cell: renderCell,
    };
  });
  const renderMore = (row: Row) => (
    <More
      name={nameOf(table, row)}
      items={[{ title: EDIT, icon: <PencilIcon />, href: hrefOf(row) }]}
      removal={{ says: library.goneSays(table, [row]), onRemove: () => remove([row]) }}
    />
  );
  const more = { id: 'more', title: '', cell: renderMore };
  return (
    <>
      {picked.length > 0 && (
        <div className="picked">
          <span role="status">{say(`${picked.length} chosen`, `${picked.length} 件を選択中`)}</span>
          <Button quiet onClick={() => setChosen([])}>
            {say('Choose none', '選択を外す')}
          </Button>
          <Button tone="danger" opens={dialog}>
            <TrashIcon />
            {DELETE}
          </Button>
        </div>
      )}
      <ConfirmDialog
        id={dialog}
        title={say(`Delete ${picked.length} rows?`, `${picked.length} 件を削除しますか？`)}
        description={library.goneSays(table, picked)}
        confirmLabel={DELETE}
        tone="danger"
        onConfirm={() => remove(picked)}
      />
      <Card className="listed">
        <DataTable
          label={table.title}
          columns={[...columns, more]}
          rows={rows}
          selected={picked.map(({ id }) => id)}
          onSelect={setChosen}
          selectLabel={(row) => say(`Choose ${nameOf(table, row)}`, `${nameOf(table, row)}を選ぶ`)}
          empty={<Empty title={say('There is nothing in it yet.', 'まだデータがありません。')} />}
        />
      </Card>
    </>
  );
}
