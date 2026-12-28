/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The rows of a table on a board. Each can be opened on a board that says how one of them is shown, and whom the part lets do so can change them. */
import { PencilIcon, PlusIcon } from '@najimu/icons/preact';
import { Badge, Button, Dialog, Link, Muted, Table as Grid } from '@najimu/ui/preact';
import type { StepData } from 'meguri/preact';
import { useState } from 'preact/hooks';

import { hrefOfApp, isOfApp } from './appTables';
import { Entry } from './entry';
import { More } from './more';
import type { Member, Row } from './store';
import { sortedBy, type Asked } from './summary';
import { mainOf, nameOf, valueOf, type Field, type Library } from './tables';
import type { Kept } from './useKept';
import { mayEdit } from './user';
import { EDIT, NOTHING, OPEN, say } from './words';

/** One row, on the board that shows it. */
export type Seen = { readonly board: string; readonly table: string; readonly row: string };
/** So many at once. */
const STEP = 10;
const ADD = say('Add a row', 'データを追加');

function Value({ field, row, library }: { field: Field; row: Row; library: Library }) {
  const value = valueOf(row, field);
  const text = library.says(field, value);
  if (field.tone === undefined) return text;
  const tones = ['success', 'warning', 'danger'] as const;
  const tone = tones.find((one) => one === row.values[field.tone ?? '']);
  return <Badge {...(tone !== undefined && { tone })}>{text}</Badge>;
}

type Props = {
  title: string;
  asked: Asked;
  data: StepData;
  library: Library;
  kept: Pick<Kept, 'organization' | 'addRow' | 'putRow' | 'removeRows'>;
  user: Member | undefined;
  /** The board that it is on. Left out where nothing can be opened. */
  board: string | undefined;
  /** Where a row leads. Left out where nothing can be opened. */
  hrefFor: ((seen: Seen) => string) | undefined;
};
export function RowsPart({ title, asked, data, library, kept, user, board, hrefFor }: Props) {
  const [most, setMost] = useState(STEP);
  /** The row that is changed, or null for a new one. */
  const [meant, setMeant] = useState<Row | null>();
  const { table, shows } = asked;
  if (table === undefined) return null;
  const rows = sortedBy(asked, library);
  const { opens = '' } = data;
  const main = mainOf(shows);
  const isApp = isOfApp(table.id);
  const canEdit = library.canChange(table.id) && mayEdit(kept.organization, user, data['edits']);
  const hrefOf = (row: Row): string | undefined => {
    if (isApp) return board === undefined ? undefined : hrefOfApp(table.id, row, board);
    return opens === '' ? undefined : hrefFor?.({ board: opens, table: table.id, row: row.id });
  };
  const close = (): void => setMeant(undefined);
  return (
    <>
      {canEdit ? (
        <div>
          <Button onClick={() => setMeant(null)}>
            <PlusIcon />
            {ADD}
          </Button>
        </div>
      ) : null}
      {rows.length === 0 ? (
        <Muted>{NOTHING}</Muted>
      ) : (
        <Grid label={title}>
          <thead>
            <tr>
              {shows.map((field) => (
                <th key={field.id} scope="col">
                  {field.title}
                </th>
              ))}
              {canEdit ? <th scope="col" aria-label={say('Actions', '操作')} /> : null}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, most).map((row) => (
              <tr key={row.id}>
                {shows.map((field) => {
                  const href = field === main ? hrefOf(row) : undefined;
                  const value = <Value field={field} row={row} library={library} />;
                  return (
                    <td key={field.id}>
                      {href === undefined ? (
                        value
                      ) : (
                        <Link
                          href={href}
                          aria-label={`${OPEN}: ${library.says(field, valueOf(row, field))}`}
                        >
                          {value}
                        </Link>
                      )}
                    </td>
                  );
                })}
                {canEdit ? (
                  <td className="last">
                    <More
                      name={nameOf(table, row)}
                      items={[{ title: EDIT, icon: <PencilIcon />, onClick: () => setMeant(row) }]}
                      removal={{
                        says: library.goneSays(table, [row]),
                        onRemove: () => void kept.removeRows(table.id, [row.id], user?.name),
                      }}
                    />
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </Grid>
      )}
      {rows.length > most && (
        <div>
          <Button quiet onClick={() => setMost(most + STEP)}>
            {say(
              `Show more (${rows.length - most} left)`,
              `もっと見る（あと ${rows.length - most} 件）`,
            )}
          </Button>
        </div>
      )}
      {meant !== undefined && canEdit ? (
        <Dialog open title={meant === null ? ADD : nameOf(table, meant)} onClose={close}>
          <Entry
            table={table}
            library={library}
            row={meant ?? undefined}
            onSave={(values) =>
              meant === null
                ? kept.addRow({ table: table.id, values, by: user?.name })
                : kept.putRow(table.id, { ...meant, values, by: user?.name })
            }
            onClose={close}
          />
        </Dialog>
      ) : null}
    </>
  );
}
