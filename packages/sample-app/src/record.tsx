/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** A row of the database on a board: each field has what the column of the same name says, and the buttons change it. */
import { PencilIcon } from '@najimu/icons/preact';
import { Empty } from '@najimu/ui/preact';
import { useState } from 'preact/hooks';

import { Filling } from './board';
import { Entry } from './entry';
import { More } from './more';
import { Head, type PartProps } from './part';
import type { Seen } from './rowsPart';
import { SavedBy } from './savedBy';
import { nameOf } from './tables';
import { EDIT, say } from './words';

type Props = PartProps & {
  seen: Seen;
  hrefFor: (seen: Seen) => string;
  /** Where the way back leads. */
  back: string;
};
export function Record({ seen, user, kept, tables, library, hrefFor, back }: Props) {
  const [isEdited, setIsEdited] = useState(false);
  const board = kept.boards[seen.board];
  const table = library.sources.find(({ id }) => id === seen.table);
  const row = library.rowsOf(seen.table).find(({ id }) => id === seen.row);
  // A view is only to look at: its rows are those of the table that it begins at
  const home = kept.views[seen.table]?.table ?? seen.table;
  const own = tables.find(({ id }) => id === home);
  const ownRow = library.rowsOf(home).find(({ id }) => id === seen.row);
  if (
    board === undefined ||
    table === undefined ||
    row === undefined ||
    own === undefined ||
    ownRow === undefined
  )
    return (
      <>
        <Head back={back} title={board?.name ?? ''} />
        <Empty title={say('It is no longer there.', 'もうありません。')} />
      </>
    );
  const name = nameOf(table, row);
  const known = { user, kept, tables, library };
  if (isEdited)
    return (
      <>
        <Head title={name} />
        <Entry
          table={own}
          library={library}
          row={ownRow}
          onSave={(values) => kept.putRow(own.id, { ...ownRow, values, by: user?.name })}
          onClose={() => setIsEdited(false)}
        />
      </>
    );
  return (
    <>
      <Head back={back} title={name}>
        <More
          name={name}
          items={[{ title: EDIT, icon: <PencilIcon />, onClick: () => setIsEdited(true) }]}
          removal={{
            says: library.goneSays(own, [ownRow]),
            onRemove() {
              location.hash = back;
              void kept.removeRows(own.id, [ownRow.id], user?.name);
            },
          }}
        />
      </Head>
      <Filling
        {...known}
        board={board}
        open={{ table: own, row: ownRow, ...(own !== table && { seen: { table, row } }) }}
        hrefFor={hrefFor}
      />
      <SavedBy row={ownRow} />
    </>
  );
}
