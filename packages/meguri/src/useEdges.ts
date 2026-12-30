/** Where the columns of a table begin. */
import { useMemo, useRef } from '#jsx';

import { edgesOf, roomFor, USUAL, widthsFor } from './cellsPlaces';
import type { CellsDone } from './useCells';
import type { Pulled } from './useHands';

/** How wide the columns are: as somebody made them, or as wide as what was in them first. */
export function useEdges(done: CellsDone, pulled: Pulled | undefined) {
  const { cells, laid } = done;
  const knownRef = useRef<{ laid: number; widths: (number | undefined)[] }>(undefined);
  const fitting = useMemo(() => {
    const known = knownRef.current?.laid === laid ? knownRef.current.widths : undefined;
    const widths = widthsFor(cells).map(
      // A column that is only being filled does not jump with each word
      (width, at) =>
        known?.[at] ??
        (width === undefined || known === undefined ? width : Math.max(USUAL, width)),
    );
    knownRef.current = { laid, widths };
    return widths;
  }, [cells, laid]);
  const { columns, lines } = roomFor(done);
  const edges = useMemo(
    () =>
      edgesOf(columns, (column) =>
        pulled?.column === column
          ? pulled.width
          : (cells.widths?.[String(column)] ?? fitting[column] ?? USUAL),
      ),
    [columns, cells.widths, fitting, pulled],
  );
  return { edges, columns, lines };
}
