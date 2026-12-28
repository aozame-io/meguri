/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The parts of a board that show what is in the database: a number, a chart, or the rows themselves. */
import { Heading, Muted, Stat } from '@najimu/ui/preact';
import { diagramFromChart, DiagramView, type Chart, type WorkflowStep } from 'meguri/preact';
import { useContext, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';

import { TREE } from './form';
import { RowsPart, type Seen } from './rowsPart';
import { AccentContext } from './settings';
import type { Member } from './store';
import { askedBy, chartOf, nameOfWay, rowsIn, totalOf } from './summary';
import type { Library } from './tables';
import { TreePart } from './treePart';
import type { Kept } from './useKept';
import { lang, NOTHING } from './words';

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
  const accent = useContext(AccentContext);
  const diagram = useMemo(() => {
    // The parts of a circle have to differ from each other, so they keep their own colors
    const own = chart.as === 'pie' ? chart : { ...chart, colors: [accent] };
    return diagramFromChart(own, { width: Math.max(160, width - 4), height: HEIGHT });
  }, [chart, width, accent]);
  const says = chart.rows.map(({ label, values }) => `${label} ${written(values[0])}`).join(', ');
  return (
    <div ref={ref} className="plot">
      {width > 0 && <DiagramView label={`${title}: ${says}`} diagram={diagram} />}
    </div>
  );
}

type Props = {
  part: Pick<WorkflowStep, 'kind' | 'text' | 'data'>;
  library: Library;
  kept: Pick<Kept, 'boards' | 'organization' | 'addRow' | 'putRow' | 'removeRows'>;
  user: Member | undefined;
  /** The board that it is on. Left out while that is put together: nothing is opened from there. */
  board?: string;
  hrefFor?: (seen: Seen) => string;
};
export function Shown({ part: { kind, text, data }, library, kept, user, board, hrefFor }: Props) {
  const asked = useMemo(() => askedBy(data, library.sources), [data, library]);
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
  const isEmpty = table === undefined || rowsIn(asked, library).length === 0;
  return (
    <>
      <Heading level={2}>{text}</Heading>
      {kind === 'rows' && (
        <RowsPart
          title={text}
          asked={asked}
          data={data}
          library={library}
          kept={kept}
          user={user}
          board={board}
          hrefFor={Object.hasOwn(kept.boards, data['opens'] ?? '') ? hrefFor : undefined}
        />
      )}
      {kind === TREE && table !== undefined && !isEmpty && (
        <TreePart title={text} table={table} data={data} library={library} />
      )}
      {chart !== undefined && <Plot title={text} chart={chart} />}
      {(isEmpty && (kind !== 'rows' || table === undefined)) ||
      (kind === 'chart' && chart === undefined) ? (
        <Muted>{NOTHING}</Muted>
      ) : null}
    </>
  );
}
