/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** A row of the database on a board: each field has what the column of the same name says. */
import { PencilIcon } from '@najimu/icons/preact';
import { Empty } from '@najimu/ui/preact';
import { FormFields, formOf } from 'meguri/preact';

import { BUTTON, fieldOf, isShown } from './form';
import { More } from './more';
import { Head, type PartProps } from './part';
import { linkTo } from './route';
import type { Seen } from './rowsPart';
import { Shown } from './shown';
import { nameOf, valueOf } from './tables';
import { EDIT, say } from './words';

type Props = PartProps & {
  seen: Seen;
  hrefFor: (seen: Seen) => string;
  /** Where the way back leads. */
  back: string;
};
export function Record({ seen, kept, tables, library, hrefFor, back }: Props) {
  const board = kept.boards[seen.board];
  const table = tables.find(({ id }) => id === seen.table);
  const row = library.rowsOf(seen.table).find(({ id }) => id === seen.row);
  if (board === undefined || table === undefined || row === undefined)
    return (
      <>
        <Head back={back} title={board?.name ?? ''} />
        <Empty title={say('It is no longer there.', 'もうありません。')} />
      </>
    );
  const parts = formOf(board.form);
  // A button is for what is filled in
  const fields = parts.fields.filter(({ kind }) => kind !== BUTTON);
  return (
    <>
      <Head back={back} title={nameOf(table, row)}>
        <More
          name={nameOf(table, row)}
          items={[
            {
              title: EDIT,
              icon: <PencilIcon />,
              href: linkTo({ part: 'database', id: table.id, view: 'row', more: [row.id] }),
            },
          ]}
          removal={{
            says: library.goneSays(table, [row]),
            onRemove() {
              location.hash = back;
              void kept.removeRows(table.id, [row.id]);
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
                    tables={tables}
                    library={library}
                    boards={kept.boards}
                    hrefFor={hrefFor}
                  />
                </div>
              );
            const column = table.fields.find(({ title }) => title.trim() === part.text.trim());
            return (
              <dl>
                <dt>{part.text}</dt>
                <dd>{column === undefined ? '—' : library.says(column, valueOf(row, column))}</dd>
              </dl>
            );
          }}
        </FormFields>
      </div>
    </>
  );
}
