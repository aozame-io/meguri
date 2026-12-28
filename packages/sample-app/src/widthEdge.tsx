/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The edge of a part of a board, which is dragged to make it wider or narrower. The arrow keys do it too. */
import { COLUMNS } from './form';
import { say } from './words';

/** Less than this is too narrow for a name. */
const LEAST = 2;
const sound = (span: number): number => Math.min(COLUMNS, Math.max(LEAST, Math.round(span)));

type Props = { title: string; span: number; onSpan: (span: number) => void };
export function WidthEdge({ title, span, onSpan }: Props) {
  const drag = (edge: HTMLElement, pointerId: number, clientX: number): void => {
    const cell = edge.closest('[data-drag-item]');
    if (cell === null || !edge.hasPointerCapture(pointerId)) return;
    const { left } = cell.getBoundingClientRect();
    const { clientWidth, dataset } = edge;
    const width = Number(dataset['column']);
    const next = sound((clientX - left + clientWidth / 2) / width);
    if (next !== span) onSpan(next);
  };
  return (
    <div
      className="edge"
      role="slider"
      tabIndex={0}
      aria-label={say(`Width of ${title}`, `「${title}」の横幅`)}
      aria-valuemin={LEAST}
      aria-valuemax={COLUMNS}
      aria-valuenow={span}
      onPointerDown={({ currentTarget: edge, pointerId }) => {
        const list = edge.closest('[data-drag-list]');
        if (list === null) return;
        const gap = Number.parseFloat(getComputedStyle(list).columnGap);
        edge.dataset['column'] = String((list.clientWidth + gap) / COLUMNS);
        edge.setPointerCapture(pointerId);
      }}
      onPointerMove={({ currentTarget, pointerId, clientX }) =>
        drag(currentTarget, pointerId, clientX)
      }
      onKeyDown={(event) => {
        const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (by === undefined) return;
        event.preventDefault();
        onSpan(sound(span + by));
      }}
    />
  );
}
