/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The rows of a table on a board. Each can be opened on a board that says how one of them is shown, and whom the part lets do so can change them. */
import { PencilIcon, PlusIcon } from '@najimu/icons/preact';
import { Button, Dialog, Link, Muted, Table as Grid } from '@najimu/ui/preact';
import type { StepData } from 'meguri/preact';
import { useState } from 'preact/hooks';

import { hrefOfApp, isOfApp } from './appTables';
import { Cards } from './cards';
import { Entry } from './entry';
import { More } from './more';
import type { Member, Row } from './store';
import { sortedBy, type Asked } from './summary';
import { mainOf, valueOf, type Field, type Library } from './tables';
import type { Kept } from './useKept';
import { mayEdit } from './user';
import { EDIT, NOTHING, OPEN, say } from './words';

/** One row, on the board that shows it. */
export type Seen = { readonly board: string; readonly table: string; readonly row: string };
/** So many at once. */
const [ROWS, CARDS] = [10, 12];
const ADD = say('Add a row', 'データを追加');

type Props = {
  /** Each on a card, instead of below each other. */
  isCards?: boolean;
  title: string;
  asked: Asked;
  data: StepData;
  library: Library;
  kept: Pick<Kept, 'organization' | 'addRow' | 'putRow' | 'removeRows'>;
  user: Member | undefined;
  /** Where a row leads. Left out where nothing can be opened. */
  hrefFor: ((seen: Seen) => string) | undefined;
};
export function RowsPart(props: Props) {
  const { isCards = false, title, asked, data, library, kept, user, hrefFor } = props;
  const step = isCards ? CARDS : ROWS;
  const [pages, setPages] = useState(1);
  const most = pages * step;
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
    if (isApp) return hrefOfApp(table.id, row);
    return opens === '' ? undefined : hrefFor?.({ board: opens, table: table.id, row: row.id });
  };
  const says = (row: Row, field: Field): string => library.says(field, valueOf(row, field));
  const renderMore = (row: Row) => (
    <More
      name={library.calledOf(table, row)}
      items={[{ title: EDIT, icon: <PencilIcon />, onClick: () => setMeant(row) }]}
      removal={{
        says: library.goneSays(table, [row]),
        onRemove: () => void kept.removeRows(table.id, [row.id], user?.name),
      }}
    />
  );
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
      ) : isCards ? (
        <Cards
          label={title}
          items={rows.slice(0, most).map((row) => ({
            id: row.id,
            title: main === undefined ? '' : says(row, main),
            href: hrefOf(row),
            facts: shows
              .filter((field) => field !== main)
              .map((field) => ({ name: field.title, value: says(row, field) })),
            actions: canEdit ? renderMore(row) : undefined,
          }))}
        />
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
                  const value = says(row, field);
                  return (
                    <td key={field.id}>
                      {href === undefined ? (
                        value
                      ) : (
                        <Link href={href} aria-label={`${OPEN}: ${value}`}>
                          {value}
                        </Link>
                      )}
                    </td>
                  );
                })}
                {canEdit ? <td className="last">{renderMore(row)}</td> : null}
              </tr>
            ))}
          </tbody>
        </Grid>
      )}
      {rows.length > most && (
        <div>
          <Button quiet onClick={() => setPages(pages + 1)}>
            {say(
              `Show more (${rows.length - most} left)`,
              `もっと見る（あと ${rows.length - most} 件）`,
            )}
          </Button>
        </div>
      )}
      {meant !== undefined && canEdit ? (
        <Dialog open title={meant === null ? ADD : library.calledOf(table, meant)} onClose={close}>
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
