/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The parts of a board that show what is in the database: a number, a chart, or the rows themselves. */
import { Heading, Muted, Stat } from '@najimu/ui/preact';
import { diagramFromChart, DiagramView, type Chart, type WorkflowStep } from 'meguri/preact';
import { useContext, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';

import { BoardsPart } from './boardsPart';
import { BOARDS, ORG_CHART, PEOPLE, RUNS } from './form';
import { OrgChartPart } from './orgChartPart';
import { PeoplePart } from './peoplePart';
import { RowsPart, type Seen } from './rowsPart';
import { RunsPart } from './runsPart';
import { AccentContext } from './settings';
import type { Member } from './store';
import { askedBy, chartOf, nameOfWay, rowsIn, totalOf } from './summary';
import type { Library } from './tables';
import type { Kept } from './useKept';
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
  kept: Pick<Kept, 'boards' | 'runs' | 'flows' | 'organization' | 'changeOrganization'>;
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
  if (kind === RUNS)
    return (
      <>
        <Heading level={2}>{text}</Heading>
        <RunsPart title={text} data={data} kept={kept} user={user} board={board} />
      </>
    );
  if (kind === BOARDS)
    return (
      <>
        <Heading level={2}>{text}</Heading>
        <BoardsPart title={text} which={data['which']} kept={kept} user={user} board={board} />
      </>
    );
  if (kind === ORG_CHART)
    return (
      <>
        <Heading level={2}>{text}</Heading>
        <OrgChartPart title={text} organization={kept.organization} isStill={board === undefined} />
      </>
    );
  if (kind === PEOPLE)
    return (
      <>
        <Heading level={2}>{text}</Heading>
        <PeoplePart title={text} kept={kept} isStill={board === undefined} />
      </>
    );
  const { table } = asked;
  const isEmpty = table === undefined || rowsIn(asked, library).length === 0;
  return (
    <>
      <Heading level={2}>{text}</Heading>
      {kind === 'rows' && !isEmpty && (
        <RowsPart
          title={text}
          asked={asked}
          data={data}
          library={library}
          hrefFor={Object.hasOwn(kept.boards, data['opens'] ?? '') ? hrefFor : undefined}
        />
      )}
      {chart !== undefined && <Plot title={text} chart={chart} />}
      {isEmpty || (kind === 'chart' && chart === undefined) ? <Muted>{NOTHING}</Muted> : null}
    </>
  );
}
