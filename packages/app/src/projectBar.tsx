/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { dayAfter, daysFrom } from '@meguri-dev/project';

import { useRef, useState } from '#jsx';

import type { Bar } from './projectChart';
import type { Days } from './projectDays';

import s from './project.module.css';

/** Which end is taken, or both. */
type Side = 'from' | 'to' | 'both';
/** How far the days are from those in the file. */
type Shift = { readonly from: number; readonly to: number };
const STILL: Shift = { from: 0, to: 0 };
const isStill = ({ from, to }: Shift): boolean => from === 0 && to === 0;

/** So near an end of a bar that is wide enough, that end is taken. */
const EDGE = 8;
const LEAST = EDGE * 3;
/** Less than this is a press. */
const SLACK = 4;
const px = (size: number): string => `${String(size)}px`;

/** Which part of the bar is under the pointer. */
function sideAt(event: PointerEvent, box: DOMRect): Side {
  if (box.width < LEAST) return 'both';
  if (event.clientX - box.left < EDGE) return 'from';
  return box.right - event.clientX < EDGE ? 'to' : 'both';
}

export type TaskBarProps = {
  bar: Bar;
  /** The days cannot be changed. */
  isFixed: boolean;
  onOpen: (() => void) | undefined;
  /** Whether it was written. */
  onMove: (days: Days) => Promise<boolean>;
};
/** Lies over the bar of a task: a press opens its row, and a pull moves the task, or one of its ends. */
export function TaskBar({ bar, isFixed, onOpen, onMove }: TaskBarProps) {
  const { task } = bar;
  const { from = '', to = '' } = task;
  // Where the end is before the beginning, the chart shows one day
  const last = to < from ? from : to;
  const [shift, setShift] = useState(STILL);
  const [drawn, setDrawn] = useState(bar);
  if (drawn !== bar) {
    setDrawn(bar);
    setShift(STILL);
  }
  const pullRef = useRef<{ side: Side; at: number; id: number; isPulled: boolean } | undefined>(
    undefined,
  );
  const wasPulledRef = useRef(false);
  // Not by the width: in a chart of years, a bar of one day is wider than that
  const length = daysFrom(from, last);
  const shifted = (side: Side, by: number): Shift => {
    if (side === 'both') return { from: by, to: by };
    // At least one day is left
    return side === 'from'
      ? { from: Math.min(by, length - 1), to: 0 }
      : { from: 0, to: Math.max(by, 1 - length) };
  };
  const days = { from: dayAfter(from, shift.from), to: dayAfter(last, shift.to) };
  const put = async (): Promise<void> => {
    // Once it is written the chart is drawn anew, and until then the bar stays where it was put
    if (isStill(shift) || !(await onMove(days))) setShift(STILL);
  };
  const stop = (): void => {
    pullRef.current = undefined;
    setShift(STILL);
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    // The browser may not have told of a press after the last pull
    wasPulledRef.current = false;
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (event.key === 'Escape' && !isStill(shift)) {
      event.stopPropagation();
      stop();
    }
    if (by === undefined || isFixed) return;
    event.preventDefault();
    // With Shift only the end goes, as text is chosen
    setShift((now) =>
      event.shiftKey
        ? { from: now.from, to: Math.max(now.to + by, now.from + 1 - length) }
        : { from: now.from + by, to: now.to + by },
    );
  };
  return (
    // oxlint-disable-next-line react/forbid-elements -- it lies unseen over the bar of the drawing, and is as large
    <button
      type="button"
      className={s['bar']}
      data-moved={!isStill(shift)}
      data-fixed={isFixed}
      aria-label={`${task.item.id} ${task.item.title} ${days.from} – ${days.to}`}
      title={isStill(shift) ? `${days.from} – ${days.to}` : undefined}
      style={{
        left: px(bar.x + shift.from * bar.day),
        top: px(bar.y),
        width: px(bar.width + (shift.to - shift.from) * bar.day),
        height: px(bar.height),
      }}
      onPointerDown={(event: PointerEvent & { currentTarget: HTMLElement }) => {
        wasPulledRef.current = false;
        if (isFixed || event.button !== 0) return;
        const { currentTarget: button } = event;
        button.setPointerCapture(event.pointerId);
        const side = sideAt(event, button.getBoundingClientRect());
        pullRef.current = { side, at: event.clientX, id: event.pointerId, isPulled: false };
      }}
      onPointerMove={(event: PointerEvent & { currentTarget: HTMLElement }) => {
        const pull = pullRef.current;
        if (pull === undefined) {
          const side = isFixed
            ? 'both'
            : sideAt(event, event.currentTarget.getBoundingClientRect());
          event.currentTarget.dataset['side'] = side;
          return;
        }
        if (pull.id !== event.pointerId) return;
        const by = event.clientX - pull.at;
        pull.isPulled ||= Math.abs(by) >= SLACK;
        if (pull.isPulled) setShift(shifted(pull.side, Math.round(by / bar.day)));
      }}
      onPointerUp={() => {
        const pull = pullRef.current;
        pullRef.current = undefined;
        if (pull?.isPulled !== true) return;
        wasPulledRef.current = true;
        void put();
      }}
      onPointerCancel={stop}
      onKeyDown={onKeyDown}
      onBlur={stop}
      onClick={() => {
        if (wasPulledRef.current) wasPulledRef.current = false;
        else if (isStill(shift)) onOpen?.();
        // Enter, after the arrow keys
        else void put();
      }}
    >
      {isStill(shift) ? null : <span className={s['days']}>{`${days.from} – ${days.to}`}</span>}
    </button>
  );
}
