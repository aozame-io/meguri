/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What was filled in: as cards by where they are in a flow, or as it lies in a table. */
import { Badge, Button, Card, Table as Grid } from '@najimu/ui/preact';
import { workflowOf, type Diagram } from 'meguri/preact';
import { useState } from 'preact/hooks';

import { Opened, State } from './card';
import { Entry } from './entry';
import { approversIn, progressOf } from './flow';
import { formFrom } from './form';
import type { Row } from './store';
import { nameOf, valueOf, type Library, type Table } from './tables';
import { flowOf, type Kept } from './useKept';
import { OPEN, say } from './words';

type Known = {
  library: Library;
  kept: Pick<Kept, 'boards' | 'flows' | 'addRow' | 'putRow' | 'removeRow'>;
};
type Placed = { readonly table: Table; readonly row: Row };

/** One of them, to look at, to decide on or to change. */
function One({ table, row, library, kept, onClose }: Known & Placed & { onClose: () => void }) {
  const [isWriting, setIsWriting] = useState(false);
  const board = kept.boards[row.board ?? ''];
  const back = (): void => setIsWriting(false);
  return isWriting ? (
    <Entry
      title={board?.name ?? table.title}
      table={table}
      form={board?.form ?? formFrom(table)}
      flow={flowOf(kept, board)}
      board={row.board}
      library={library}
      row={row}
      onSend={(draft) => kept.putRow(table.id, { ...draft, id: row.id })}
      onSent={back}
      onClose={back}
    />
  ) : (
    <Opened
      table={table}
      row={row}
      library={library}
      onChange={(next) => kept.putRow(table.id, next)}
      onEdit={() => setIsWriting(true)}
      onRemove={() => void kept.removeRow(table.id, row.id)}
      onClose={onClose}
    />
  );
}

type Lane = { readonly title: string; readonly rows: readonly Placed[] };
/** Sent back, then who approves in the order of the flow, then done. */
function lanesOf(rows: readonly Placed[], flow: Diagram): Lane[] {
  const placed = rows.map((one) => ({ ...one, ...progressOf(one.row) }));
  const waiting = placed.flatMap(({ waitsFor }) => waitsFor ?? []);
  const returned = rows.filter(({ row }) => row.isReturned);
  const done = placed.filter(({ row, waitsFor }) => !row.isReturned && waitsFor === undefined);
  // A flow of before may wait for somebody who is not in that of now
  const approvers = [...new Set([...approversIn(workflowOf(flow)), ...waiting])];
  return [
    ...(approvers.length === 0 && returned.length === 0
      ? []
      : [{ title: say('Sent back', '差し戻し'), rows: returned }]),
    ...approvers.map((who) => ({
      title: say(`Waits for ${who}`, `${who}の承認待ち`),
      rows: placed.filter(({ waitsFor }) => waitsFor === who),
    })),
    { title: say('Done', '完了'), rows: done },
  ];
}
/** On a card there is room for a few of them. */
const SHOWN = 3;
type CardsProps = Known & {
  /** The id of the flow. */
  id: string;
  drawing: Diagram;
  tables: readonly Table[];
};
/** All that goes through a flow, by where it is. */
export function Cards({ id, drawing, tables, library, kept }: CardsProps) {
  const [open, setOpen] = useState<Placed>();
  const rows = tables.flatMap((table) =>
    library
      .rowsOf(table.id)
      .filter(({ flow }) => flow === id)
      .map((row) => ({ table, row })),
  );
  const chosen = rows.find(
    ({ table, row }) => table.id === open?.table.id && row.id === open.row.id,
  );
  if (chosen !== undefined)
    return <One {...chosen} library={library} kept={kept} onClose={() => setOpen(undefined)} />;
  return (
    <div className="lanes">
      {lanesOf(rows, drawing).map(({ title, rows: own }) => (
        <section key={title} className="lane" aria-label={title}>
          <div className="row">
            <h3>{title}</h3>
            <Badge>{own.length}</Badge>
          </div>
          {own.map(({ table, row }) => {
            const name = nameOf(table, row);
            const more = table.fields.filter(
              ({ isNumbered, asks, ...field }) =>
                !isNumbered && asks !== 'yesNo' && row.values[field.id] !== name,
            );
            return (
              <Card key={`${table.id} ${row.id}`} title={name} level={4}>
                <dl>
                  {more.slice(0, SHOWN).map((field) => (
                    <div key={field.id}>
                      <dt>{field.title}</dt>
                      <dd>{library.says(field, valueOf(row, field))}</dd>
                    </div>
                  ))}
                </dl>
                <Button aria-label={`${OPEN}: ${name}`} onClick={() => setOpen({ table, row })}>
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
/** All that is in a table. */
export function Data({ table, library, kept }: Known & { table: Table }) {
  const [open, setOpen] = useState<string>();
  const [isWriting, setIsWriting] = useState(false);
  const rows = library.rowsOf(table.id);
  const chosen = rows.find(({ id }) => id === open);
  if (chosen !== undefined)
    return (
      <One
        table={table}
        row={chosen}
        library={library}
        kept={kept}
        onClose={() => setOpen(undefined)}
      />
    );
  if (isWriting)
    return (
      <Entry
        title={table.title}
        table={table}
        form={formFrom(table)}
        flow={undefined}
        board={undefined}
        library={library}
        row={undefined}
        onSend={(draft) => kept.addRow(table.id, draft)}
        onSent={() => setIsWriting(false)}
        onClose={() => setIsWriting(false)}
      />
    );
  return (
    <>
      <div>
        <Button onClick={() => setIsWriting(true)}>{say('Add a row', 'データを追加')}</Button>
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
                    onClick={() => setOpen(row.id)}
                  >
                    {OPEN}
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
