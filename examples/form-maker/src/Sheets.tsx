/** The sheets as they are printed, on the screen or on paper. */
import { workflowOf, type Diagram } from 'meguri/react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Cell, type Filled } from './Cell';
import { sizeOf } from './sheet';
import { say } from './words';

type Props = { sheet: Diagram; parts: Parameters<typeof Cell>[0]['parts']; filled: Filled };

function All({ sheet, parts, filled }: Props) {
  const { width, height } = sizeOf(sheet);
  return sheet.pages.map((page, i) => (
    <section
      key={page.id}
      className="sheet"
      aria-label={say(`Sheet ${i + 1}`, `${i + 1} 枚目`)}
      style={{ width: `${width}mm`, height: `${height}mm` }}
    >
      {workflowOf(sheet, i).steps.map((cell) => {
        const { x, y, width: wide, height: high } = cell.box;
        return (
          <div
            key={cell.id}
            className="place"
            style={{ left: x, top: y, width: wide, height: high }}
          >
            <Cell cell={cell} parts={parts} filled={filled} />
          </div>
        );
      })}
    </section>
  ));
}

/** On the screen they get smaller where there is less room. */
export function Sheets(props: Props & { onOver: (count: number) => void }) {
  const { sheet, onOver } = props;
  const roomRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const { width, height } = sizeOf(sheet);
  const wide = (width * 96) / 25.4;
  useEffect(() => {
    const room = roomRef.current;
    if (room === null) return undefined;
    const watching = new ResizeObserver(() => setScale(Math.min(1, room.clientWidth / wide)));
    watching.observe(room);
    return () => watching.disconnect();
  }, [wide]);
  useEffect(() => {
    onOver(roomRef.current?.querySelectorAll('[data-over]').length ?? 0);
  });
  return (
    <div ref={roomRef} className="sheets">
      <div className="scaled" style={{ zoom: scale }}>
        <All {...props} />
      </div>
      {createPortal(
        <div className="printed" aria-hidden="true">
          <style>{`@page { size: ${width}mm ${height}mm; margin: 0 }`}</style>
          <All {...props} />
        </div>,
        document.body,
      )}
    </div>
  );
}
