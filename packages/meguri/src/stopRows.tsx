/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Paint, Stop } from '@meguri-dev/core/internal';

import { TrashIcon } from '#icons';
import { ToolButton } from '#najimu-ui';

import { ColorRow, NumberRow } from './fields';
import type { SomeProps } from './formatParts';

import s from './panel.module.css';

export type PaintRowsProps = Pick<SomeProps, 'words'> & {
  paint: Paint;
  /** Tells what to do with the paint as it is by then: two fields can change before the panel is drawn again. */
  onChange: (change: (now: Paint) => Paint, group?: string) => void;
};
/** The colors of a gradient, each with its place on the way. */
export function StopRows({ words, paint, onChange }: PaintRowsProps) {
  const { stops } = paint;
  const set = (i: number, change: Partial<Stop>, group: string): void => {
    onChange(
      (now) => ({
        ...now,
        stops: now.stops.map((stop, j) => (i === j ? { ...stop, ...change } : stop)),
      }),
      `${group} ${String(i)}`,
    );
  };
  return stops.map((stop, i) => (
    <div key={words.stop(i + 1)} role="group" aria-label={words.stop(i + 1)} className={s['stop']}>
      <div className={s['layer']}>
        <ColorRow
          words={words}
          label={words.stop(i + 1)}
          value={stop.color}
          onChange={(color) => set(i, { color: color ?? stop.color }, 'color')}
        />
        {stops.length < 3 ? null : (
          <ToolButton
            icon={<TrashIcon />}
            label={words.removeStop(i + 1)}
            onClick={() => onChange((now) => ({ ...now, stops: now.stops.toSpliced(i, 1) }))}
          />
        )}
      </div>
      <div className={s['pairs']}>
        <NumberRow
          label={words.stopAt}
          value={stop.at * 100}
          min={0}
          max={100}
          step={5}
          unit="%"
          onChange={(percent) => set(i, { at: percent / 100 }, 'at')}
        />
        <NumberRow
          label={words.stopOpacity}
          value={(stop.opacity ?? 1) * 100}
          min={0}
          max={100}
          step={5}
          unit="%"
          onChange={(percent) => set(i, { opacity: percent / 100 }, 'seen')}
        />
      </div>
    </div>
  ));
}
/** The colors of grain, which lie about by chance. */
export function GrainRows({ words, paint: { stops }, onChange }: PaintRowsProps) {
  return stops.map((stop, i) => (
    <div key={words.stop(i + 1)} className={s['layer']}>
      <ColorRow
        words={words}
        label={words.stop(i + 1)}
        value={stop.color}
        onChange={(color) =>
          onChange(
            (now) => ({
              ...now,
              stops: now.stops.with(i, { ...stop, color: color ?? stop.color }),
            }),
            `color ${String(i)}`,
          )
        }
      />
      {stops.length < 2 ? null : (
        <ToolButton
          icon={<TrashIcon />}
          label={words.removeStop(i + 1)}
          onClick={() => onChange((now) => ({ ...now, stops: now.stops.toSpliced(i, 1) }))}
        />
      )}
    </div>
  ));
}
