/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** A row of the database on a board: each field has what the column of the same name says. */
import { PencilIcon } from '@najimu/icons/preact';
import { DataList, Empty } from '@najimu/ui/preact';
import { FormFields, formOf } from 'meguri/preact';

import { BUTTON, fieldOf, isShown } from './form';
import { More } from './more';
import { Head, type PartProps } from './part';
import { linkTo } from './route';
import type { Seen } from './rowsPart';
import { SavedBy } from './savedBy';
import { Shown } from './shown';
import { nameOf, valueOf } from './tables';
import { isFor } from './user';
import { EDIT, say } from './words';

type Props = PartProps & {
  seen: Seen;
  hrefFor: (seen: Seen) => string;
  /** Where the way back leads. */
  back: string;
};
export function Record({ seen, user, kept, tables, library, hrefFor, back }: Props) {
  const board = kept.boards[seen.board];
  const table = library.sources.find(({ id }) => id === seen.table);
  const row = library.rowsOf(seen.table).find(({ id }) => id === seen.row);
  if (board === undefined || table === undefined || row === undefined)
    return (
      <>
        <Head back={back} title={board?.name ?? ''} />
        <Empty title={say('It is no longer there.', 'もうありません。')} />
      </>
    );
  // A view is only to look at: its rows are those of the table that it begins at
  const home = kept.views[seen.table]?.table ?? seen.table;
  const own = tables.find(({ id }) => id === home) ?? table;
  const parts = formOf(board.form);
  // A button is for what is filled in
  const fields = parts.fields.filter(
    ({ kind, data }) => kind !== BUTTON && isFor(kept.organization, user, data['for']),
  );
  return (
    <>
      <Head back={back} title={nameOf(table, row)}>
        <More
          name={nameOf(table, row)}
          items={[
            {
              title: EDIT,
              icon: <PencilIcon />,
              href: linkTo({ part: 'database', id: own.id, view: 'row', more: [row.id] }),
            },
          ]}
          removal={{
            says: library.goneSays(own, [row]),
            onRemove() {
              location.hash = back;
              void kept.removeRows(own.id, [row.id], user?.name);
            },
          }}
        />
      </Head>
      <div className={fields.some(isShown) ? 'form' : 'form box'}>
        <FormFields form={{ ...parts, fields }}>
          {(part) => {
            if (fieldOf(part) === undefined)
              return (
                <div className="shown">
                  <Shown
                    part={part}
                    library={library}
                    kept={kept}
                    user={user}
                    board={seen.board}
                    hrefFor={hrefFor}
                  />
                </div>
              );
            const column = table.fields.find(({ title }) => title.trim() === part.text.trim());
            return (
              <DataList
                items={[
                  {
                    name: part.text,
                    value: column === undefined ? '—' : library.says(column, valueOf(row, column)),
                  },
                ]}
              />
            );
          }}
        </FormFields>
      </div>
      <SavedBy row={row} />
    </>
  );
}
