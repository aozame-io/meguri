/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The rows of a table, as cards by where they are or as they lie in the database. */
import { Badge, Button, Card, Table as Grid } from '@najimu/ui/preact';
import { workflowOf, type Diagram } from 'meguri/preact';
import { useState } from 'preact/hooks';

import { Opened, State } from './card';
import { Entry } from './entry';
import { approversIn, progressOf } from './flow';
import type { Row } from './store';
import { nameOf, valueOf, type Library, type Table } from './tables';
import type { Kept } from './useKept';
import { say } from './words';

type ListProps = {
  table: Table;
  library: Library;
  onOpen: (id: string) => void;
};
const OPEN = say('Open', '開く');

type Lane = { readonly title: string; readonly rows: readonly Row[] };
/** Sent back, then who approves in the order of the flow, then done. */
function lanesOf(rows: readonly Row[], flow: Diagram): Lane[] {
  const placed = rows.map((row) => ({ row, ...progressOf(row) }));
  const waiting = placed.flatMap(({ waitsFor }) => waitsFor ?? []);
  const returned = rows.filter(({ isReturned }) => isReturned);
  const done = placed.filter(({ row, waitsFor }) => !row.isReturned && waitsFor === undefined);
  // A flow of before may wait for somebody who is not in that of now
  const approvers = [...new Set([...approversIn(workflowOf(flow)), ...waiting])];
  return [
    ...(approvers.length === 0 && returned.length === 0
      ? []
      : [{ title: say('Sent back', '差し戻し'), rows: returned }]),
    ...approvers.map((who) => ({
      title: say(`Waits for ${who}`, `${who}の承認待ち`),
      rows: placed.filter(({ waitsFor }) => waitsFor === who).map(({ row }) => row),
    })),
    { title: say('Done', '完了'), rows: done.map(({ row }) => row) },
  ];
}
/** On a card there is room for a few of them. */
const SHOWN = 3;
function Cards({ table, library, onOpen, flow }: ListProps & { flow: Diagram }) {
  return (
    <div className="lanes">
      {lanesOf(library.rowsOf(table.id), flow).map(({ title, rows }) => (
        <section key={title} className="lane" aria-label={title}>
          <div className="row">
            <h2>{title}</h2>
            <Badge>{rows.length}</Badge>
          </div>
          {rows.map((row) => {
            const name = nameOf(table, row);
            const more = table.fields.filter(
              ({ isNumbered, asks, ...field }) =>
                !isNumbered && asks !== 'yesNo' && row.values[field.id] !== name,
            );
            return (
              <Card key={row.id} title={name} level={3}>
                <dl>
                  {more.slice(0, SHOWN).map((field) => (
                    <div key={field.id}>
                      <dt>{field.title}</dt>
                      <dd>{library.says(field, valueOf(row, field))}</dd>
                    </div>
                  ))}
                </dl>
                <Button aria-label={`${OPEN}: ${name}`} onClick={() => onOpen(row.id)}>
                  {OPEN}
                </Button>
              </Card>
            );
          })}
        </section>
      ))}
    </div>
  );
}
function Data({ table, library, onOpen }: ListProps) {
  const rows = library.rowsOf(table.id);
  if (rows.length === 0)
    return <p>{say('There is nothing in it yet.', 'まだデータがありません。')}</p>;
  return (
    <Grid label={table.title}>
      <thead>
        <tr>
          {table.fields.map(({ id, title }) => (
            <th key={id} scope="col">
              {title}
            </th>
          ))}
          <th scope="col">{say('State', '状態')}</th>
          <th scope="col">{OPEN}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            {table.fields.map((field) => (
              <td key={field.id}>{library.says(field, valueOf(row, field))}</td>
            ))}
            <td>
              <State row={row} />
            </td>
            <td>
              <Button
                size="s"
                aria-label={`${OPEN}: ${nameOf(table, row)}`}
                onClick={() => onOpen(row.id)}
              >
                {OPEN}
              </Button>
            </td>
          </tr>
        ))}
      </tbody>
    </Grid>
  );
}

type Props = {
  look: 'cards' | 'data';
  table: Table;
  form: Diagram;
  flow: Diagram;
  library: Library;
  kept: Pick<Kept, 'addRow' | 'putRow' | 'removeRow'>;
};
export function Rows({ look, table, form, flow, library, kept }: Props) {
  const [open, setOpen] = useState<string>();
  const [isWriting, setIsWriting] = useState(false);
  const row = library.rowsOf(table.id).find(({ id }) => id === open);
  if (isWriting)
    return (
      <Entry
        table={table}
        form={form}
        flow={flow}
        library={library}
        row={row}
        onSend={(draft) =>
          row === undefined
            ? kept.addRow(table.id, draft)
            : kept.putRow(table.id, { ...draft, id: row.id })
        }
        onSent={() => setIsWriting(false)}
        onClose={() => setIsWriting(false)}
      />
    );
  if (row !== undefined)
    return (
      <Opened
        table={table}
        row={row}
        library={library}
        onChange={(next) => kept.putRow(table.id, next)}
        onEdit={() => setIsWriting(true)}
        onRemove={() => void kept.removeRow(table.id, row.id)}
        onClose={() => setOpen(undefined)}
      />
    );
  // What goes through a flow is filled in with its form
  return look === 'cards' ? (
    <Cards table={table} library={library} onOpen={setOpen} flow={flow} />
  ) : (
    <>
      <div>
        <Button tone="primary" onClick={() => setIsWriting(true)}>
          {say('Fill in a new one', '新しく入力する')}
        </Button>
      </div>
      <Data table={table} library={library} onOpen={setOpen} />
    </>
  );
}
