/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The parts of a board that show what is in the database: a number, a chart, or the rows themselves. */
import { Stat, Table as Grid } from '@najimu/ui/preact';
import { diagramFromChart, DiagramView, type Chart, type WorkflowStep } from 'meguri/preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';

import { askedBy, chartOf, nameOfWay, totalOf } from './summary';
import { valueOf, type Library, type Table } from './tables';
import { lang, say } from './words';

const NOTHING = say('There is nothing to show yet.', 'まだ表示するデータがありません。');
const written = (value: number | undefined): string => value?.toLocaleString(lang) ?? '—';
const HEIGHT = 240;

/** A chart that is as wide as its place, so that its letters stay as large as the others. */
function Plot({ title, chart }: { title: string; chart: Chart }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const place = ref.current;
    if (place === null) return undefined;
    setWidth(place.clientWidth);
    const watch = new ResizeObserver(() => setWidth(place.clientWidth));
    watch.observe(place);
    return () => watch.disconnect();
  }, []);
  const diagram = useMemo(
    () => diagramFromChart(chart, { width: Math.max(160, width - 4), height: HEIGHT }),
    [chart, width],
  );
  const says = chart.rows.map(({ label, values }) => `${label} ${written(values[0])}`).join(', ');
  return (
    <div ref={ref} className="plot">
      {width > 0 && <DiagramView label={`${title}: ${says}`} diagram={diagram} />}
    </div>
  );
}

/** The latest ones come first. */
const MOST_ROWS = 10;
function Rows({ title, table, library }: { title: string; table: Table; library: Library }) {
  const rows = library.rowsOf(table.id);
  return (
    <>
      <Grid label={title}>
        <thead>
          <tr>
            {table.fields.map((field) => (
              <th key={field.id} scope="col">
                {field.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows
            .toReversed()
            .slice(0, MOST_ROWS)
            .map((row) => (
              <tr key={row.id}>
                {table.fields.map((field) => (
                  <td key={field.id}>{library.says(field, valueOf(row, field))}</td>
                ))}
              </tr>
            ))}
        </tbody>
      </Grid>
      {rows.length > MOST_ROWS && (
        <p>
          {say(
            `The latest ${MOST_ROWS} of ${rows.length}`,
            `${rows.length} 件のうち、新しい ${MOST_ROWS} 件`,
          )}
        </p>
      )}
    </>
  );
}

type Props = {
  part: Pick<WorkflowStep, 'kind' | 'text' | 'data'>;
  tables: readonly Table[];
  library: Library;
};
export function Shown({ part: { kind, text, data }, tables, library }: Props) {
  const asked = useMemo(() => askedBy(data, tables), [data, tables]);
  const chart = useMemo(
    () => (kind === 'chart' ? chartOf(asked, data['as'], library) : undefined),
    [kind, asked, data, library],
  );
  if (kind === 'stat') {
    const hint = nameOfWay(asked.way, asked.of);
    return (
      <Stat
        label={text}
        value={written(totalOf(asked, library))}
        hint={hint === text ? undefined : hint}
      />
    );
  }
  const { table } = asked;
  const isEmpty = table === undefined || library.rowsOf(table.id).length === 0;
  return (
    <>
      <h3>{text}</h3>
      {kind === 'rows' && !isEmpty && <Rows title={text} table={table} library={library} />}
      {chart !== undefined && <Plot title={text} chart={chart} />}
      {isEmpty || (kind === 'chart' && chart === undefined) ? <p>{NOTHING}</p> : null}
    </>
  );
}
