/** A cell of the sheet. Who makes the sheet sees the same one as who prints it. */
import type { WorkflowStep } from 'meguri/react';
import { useLayoutEffect, useRef } from 'react';

import { answersOf, linesOf, type Answers } from './form';
import { dayOf, saidOf } from './said';
import { partOf } from './sheet';
import { say } from './words';

/** What the sheet is filled with. Left out, the cells say what will stand there. */
export type Filled = { answers: Answers; at: number };

const [SIZE, LEAST] = [14, 7];
/** Above and below the words, as in `sheet.css`. */
const PADDING = 2;
function wordsOf(cell: WorkflowStep, parts: readonly WorkflowStep[], filled?: Filled): string {
  if (cell.kind === 'words') return cell.text;
  if (cell.kind === 'day') return dayOf(filled?.at ?? Date.now());
  const id = partOf(cell);
  const part = parts.find((one) => one.id === id);
  if (part === undefined) return say('(not in the form)', '（フォームに無い項目）');
  const answer = filled?.answers[part.id];
  if (cell.data['list'] === 'yes') {
    const chosen = linesOf(answer);
    return answersOf(part)
      .map((option) => `${chosen.includes(option) ? '☑' : '☐'} ${option}`)
      .join('　');
  }
  return filled === undefined ? say('Answer', '答え') : saidOf(part, answer);
}

type Props = {
  cell: WorkflowStep;
  parts: readonly WorkflowStep[];
  filled?: Filled | undefined;
};
export function Cell({ cell, parts, filled }: Props) {
  const { text, data, kind } = cell;
  const wordsRef = useRef<HTMLDivElement>(null);
  const words = wordsOf(cell, parts, filled);
  const size = Math.min(72, Math.max(LEAST, Number(data['size']) || SIZE));
  // Paper does not grow: a long answer gets smaller letters, as far as they can be read
  useLayoutEffect(() => {
    const place = wordsRef.current;
    const lines = place?.firstElementChild;
    if (!(place instanceof HTMLElement) || !(lines instanceof HTMLElement)) return;
    // `scrollHeight` leaves out what reaches into the padding, and the line of the box is there
    const fits = (): boolean =>
      lines.offsetHeight + 2 * PADDING <= place.clientHeight &&
      place.scrollWidth <= place.clientWidth;
    const found = Array.from({ length: 2 * (size - LEAST) + 1 }, (_, i) => size - i / 2).find(
      (one) => {
        place.style.fontSize = `${String(one)}px`;
        return fits();
      },
    );
    // For the style, and for `Sheets`, which counts them
    place.parentElement?.toggleAttribute('data-over', found === undefined);
  });
  const { head: label = 'none', frame = 'none', align, bold } = data;
  return (
    <div className="cell" data-label={kind === 'words' ? 'none' : label} data-frame={frame}>
      {kind !== 'words' && label !== 'none' && <div className="cell-label">{text}</div>}
      <div
        ref={wordsRef}
        className={filled === undefined && kind !== 'words' ? 'cell-words sample' : 'cell-words'}
        data-align={align}
        data-bold={bold}
      >
        <span>{words}</span>
      </div>
    </div>
  );
}
