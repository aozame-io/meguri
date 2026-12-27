/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The rows of a table on a board. Each can be opened on a board that says how one of them is shown. */
import { Button, Table as Grid } from '@najimu/ui/preact';
import type { StepData } from 'meguri/preact';
import { useState } from 'preact/hooks';

import { sortedBy, type Asked } from './summary';
import { valueOf, type Library } from './tables';
import { OPEN, say } from './words';

/** One row, on the board that shows it. */
export type Seen = { readonly board: string; readonly table: string; readonly row: string };
/** So many at once. */
const STEP = 10;

type Props = {
  title: string;
  asked: Asked;
  data: StepData;
  library: Library;
  /** Left out where nothing can be opened. */
  onSee: ((seen: Seen) => void) | undefined;
};
export function RowsPart({ title, asked, data, library, onSee }: Props) {
  const [most, setMost] = useState(STEP);
  const { table, shows } = asked;
  if (table === undefined) return null;
  const rows = sortedBy(asked, library);
  const board = data['opens'] ?? '';
  // Its number says less about a row than what comes next
  const main = shows.find(({ isNumbered }) => !isNumbered) ?? shows[0];
  return (
    <>
      <Grid label={title}>
        <thead>
          <tr>
            {shows.map((field) => (
              <th key={field.id} scope="col">
                {field.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, most).map((row) => (
            <tr key={row.id}>
              {shows.map((field) => {
                const text = library.says(field, valueOf(row, field));
                return (
                  <td key={field.id}>
                    {field === main && onSee !== undefined && board !== '' ? (
                      <Button
                        size="s"
                        aria-label={`${OPEN}: ${text}`}
                        onClick={() => onSee({ board, table: table.id, row: row.id })}
                      >
                        {text}
                      </Button>
                    ) : (
                      text
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </Grid>
      {rows.length > most && (
        <div>
          <Button onClick={() => setMost(most + STEP)}>
            {say(
              `Show more (${rows.length - most} left)`,
              `もっと見る（あと ${rows.length - most} 件）`,
            )}
          </Button>
        </div>
      )}
    </>
  );
}
