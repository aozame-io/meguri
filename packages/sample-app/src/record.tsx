/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** A row of the database on a board: each field has what the column of the same name says. */
import { Button } from '@najimu/ui/preact';
import { FormFields, formOf } from 'meguri/preact';

import { BUTTON, fieldOf, isShown } from './form';
import type { PartProps } from './part';
import type { Seen } from './rowsPart';
import { Shown } from './shown';
import { valueOf } from './tables';
import { BACK, say } from './words';

type Props = Pick<PartProps, 'kept' | 'tables' | 'library'> & {
  seen: Seen;
  onSee: (seen: Seen) => void;
  onBack: () => void;
};
export function Record({ seen, kept, tables, library, onSee, onBack }: Props) {
  const board = kept.boards[seen.board];
  const table = tables.find(({ id }) => id === seen.table);
  const row = library.rowsOf(seen.table).find(({ id }) => id === seen.row);
  const back = (
    <div className="row">
      <Button onClick={onBack}>{BACK}</Button>
      {board !== undefined && <h2>{board.name}</h2>}
    </div>
  );
  if (board === undefined || table === undefined || row === undefined)
    return (
      <>
        {back}
        <p>{say('It is no longer there.', 'もうありません。')}</p>
      </>
    );
  const parts = formOf(board.form);
  // A button is for what is filled in
  const fields = parts.fields.filter(({ kind }) => kind !== BUTTON);
  return (
    <>
      {back}
      <div className={fields.some(isShown) ? 'form wide' : 'form'}>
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
                    onSee={onSee}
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
