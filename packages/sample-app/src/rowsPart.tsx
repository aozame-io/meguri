/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The rows of a table on a board. Each can be opened on a board that says how one of them is shown. */
import { Button, Link, Table as Grid } from '@najimu/ui/preact';
import type { StepData } from 'meguri/preact';
import { useState } from 'preact/hooks';

import { sortedBy, type Asked } from './summary';
import { mainOf, valueOf, type Library } from './tables';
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
  /** Where a row leads. Left out where nothing can be opened. */
  hrefFor: ((seen: Seen) => string) | undefined;
};
export function RowsPart({ title, asked, data, library, hrefFor }: Props) {
  const [most, setMost] = useState(STEP);
  const { table, shows } = asked;
  if (table === undefined) return null;
  const rows = sortedBy(asked, library);
  const board = data['opens'] ?? '';
  const main = mainOf(shows);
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
                    {field === main && hrefFor !== undefined && board !== '' ? (
                      <Link
                        href={hrefFor({ board, table: table.id, row: row.id })}
                        aria-label={`${OPEN}: ${text}`}
                      >
                        {text}
                      </Link>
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
          <Button quiet onClick={() => setMost(most + STEP)}>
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
