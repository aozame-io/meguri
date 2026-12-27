/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What is in a table. */
import { Button, Table as Grid } from '@najimu/ui/preact';
import { useState } from 'preact/hooks';

import { Entry } from './entry';
import { Removing } from './listing';
import type { Row } from './store';
import { nameOf, valueOf, type Library, type Table } from './tables';
import type { Kept } from './useKept';
import { EDIT, say } from './words';

type Props = { table: Table; library: Library; kept: Kept };
export function Data({ table, library, kept }: Props) {
  /** The one that is open, or a new one. */
  const [open, setOpen] = useState<Row | 'new'>();
  const rows = library.rowsOf(table.id);
  const close = (): void => setOpen(undefined);
  if (open === 'new')
    return (
      <Entry
        table={table}
        library={library}
        row={undefined}
        onSave={(values) => kept.addRow(table.id, values)}
        onClose={close}
      />
    );
  if (open !== undefined) {
    const holders = library.holdersOf(table, open);
    return (
      <>
        <Entry
          table={table}
          library={library}
          row={open}
          onSave={(values) => kept.putRow(table.id, { ...open, values })}
          onClose={close}
        >
          <Removing
            name={nameOf(table, open)}
            isHeld={holders.length > 0}
            says={say('It cannot be undone.', '元に戻せません。')}
            onRemove={() => {
              close();
              void kept.removeRow(table.id, open.id);
            }}
          />
        </Entry>
        {holders.length > 0 && (
          <p>
            {say(
              `It cannot be deleted while it is used in: ${holders.join(', ')}`,
              `「${holders.join('」「')}」で使われているので、削除できません。`,
            )}
          </p>
        )}
      </>
    );
  }
  return (
    <>
      <div>
        <Button onClick={() => setOpen('new')}>{say('Add a row', 'データを追加')}</Button>
      </div>
      {rows.length === 0 ? (
        <p>{say('There is nothing in it yet.', 'まだデータがありません。')}</p>
      ) : (
        <Grid label={table.title}>
          <thead>
            <tr>
              {table.fields.map(({ id, title }) => (
                <th key={id} scope="col">
                  {title}
                </th>
              ))}
              <th scope="col">{EDIT}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                {table.fields.map((field) => (
                  <td key={field.id}>{library.says(field, valueOf(row, field))}</td>
                ))}
                <td>
                  <Button
                    size="s"
                    aria-label={`${EDIT}: ${nameOf(table, row)}`}
                    onClick={() => setOpen(row)}
                  >
                    {EDIT}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Grid>
      )}
    </>
  );
}
