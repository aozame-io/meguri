/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Look } from '@meguri-dev/core';
import {
  angleOf,
  GAP,
  isBlend,
  MOST_PAINTS,
  MOST_STOPS,
  PAINT_KINDS,
  patched,
  SIZE,
  soundPaints,
  type Paint,
  type Stop,
} from '@meguri-dev/core/internal';

import { PlusIcon, TrashIcon } from '#icons';
import { ToolButton } from '#najimu-ui';

import { ChooseRow, ColorRow, NumberRow } from './fields';
import type { SomeProps } from './formatParts';
import { swatchesOf } from './swatches';

import s from './panel.module.css';

const FIRST = '#7b61ff';
const LAST = '#ffffff';
/** From the color of the fill to another one, so that something is seen at once. */
const begun = (fill: string | undefined): Paint => ({
  as: 'linear',
  stops: [
    { at: 0, color: fill === undefined || fill === LAST ? FIRST : fill },
    { at: 1, color: fill === undefined || fill === LAST ? '#ffd166' : LAST },
  ],
});
/** A gradient needs two colors. The one of a pattern has to be seen on the fill. */
function turnedInto(paint: Paint, as: Paint['as'], fill: string | undefined): Paint {
  const next = { ...paint, as, angle: undefined };
  const [only, second] = paint.stops;
  if (only === undefined) return next;
  if (!isBlend(next)) {
    const seen = paint.stops.find(({ color }) => color !== fill) ?? only;
    return { ...next, stops: [seen, ...paint.stops.filter((stop) => stop !== seen)] };
  }
  return second === undefined
    ? {
        ...next,
        stops: [
          { ...only, at: 0 },
          { at: 1, color: LAST },
        ],
      }
    : next;
}
/** Another color in the middle of the widest gap. */
function withStop({ stops }: Paint): Stop[] {
  const all = stops.toSorted((a, b) => a.at - b.at);
  const gaps = all.map(({ at }, i) => (all[i + 1]?.at ?? at) - at);
  const widest = gaps.indexOf(Math.max(...gaps));
  const [before, after] = [all[widest], all[widest + 1]];
  const at = ((before?.at ?? 0) + (after?.at ?? 1)) / 2;
  return all.toSpliced(widest + 1, 0, { at, color: after?.color ?? FIRST });
}

type PaintRowsProps = Pick<SomeProps, 'words'> & {
  paint: Paint;
  /** Tells what to do with the paint as it is by then: two fields can change before the panel is drawn again. */
  onChange: (change: (now: Paint) => Paint, group?: string) => void;
};
function StopRows({ words, paint, onChange }: PaintRowsProps) {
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
  const colors = { swatches: swatchesOf(words.colorNames), swatchesLabel: words.swatches };
  return stops.map((stop, i) => (
    <div key={words.stop(i + 1)} role="group" aria-label={words.stop(i + 1)} className={s['stop']}>
      <div className={s['layer']}>
        <ColorRow
          {...colors}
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
function PaintRows({ words, paint, onChange }: PaintRowsProps) {
  const { as, stops, gap = GAP, size = SIZE, opacity = 1 } = paint;
  const [first] = stops;
  const isGradient = isBlend(paint);
  const set = (change: Partial<Paint>, group: string): void =>
    onChange((now) => ({ ...now, ...change }), group);
  return (
    <>
      {isGradient ? (
        <StopRows words={words} paint={paint} onChange={onChange} />
      ) : (
        <ColorRow
          label={words.stop(1)}
          value={first?.color ?? FIRST}
          swatches={swatchesOf(words.colorNames)}
          swatchesLabel={words.swatches}
          onChange={(color) => {
            if (color === undefined) return;
            const colored = (stop: Stop, i: number): Stop => (i === 0 ? { ...stop, color } : stop);
            onChange((now) => ({ ...now, stops: now.stops.map(colored) }), 'color');
          }}
        />
      )}
      {['radial', 'diamond', 'color'].includes(as) ? null : (
        <NumberRow
          label={words.paintAngle}
          value={angleOf(paint)}
          min={-360}
          max={360}
          step={15}
          unit="°"
          onChange={(angle) => set({ angle }, 'angle')}
        />
      )}
      {isGradient || as === 'color' ? null : (
        <NumberRow
          label={words.patternGap}
          value={gap}
          min={1}
          max={1000}
          unit="px"
          onChange={(next) => set({ gap: next }, 'gap')}
        />
      )}
      {isGradient || as === 'color' || as === 'checks' ? null : (
        <NumberRow
          label={words.patternSize}
          value={size}
          min={0.5}
          max={1000}
          step={0.5}
          unit="px"
          onChange={(next) => set({ size: next }, 'size')}
        />
      )}
      <NumberRow
        label={words.paintOpacity}
        value={opacity * 100}
        min={0}
        max={100}
        step={5}
        unit="%"
        onChange={(percent) => set({ opacity: percent / 100 }, 'opacity')}
      />
    </>
  );
}

/** Gradients and patterns over the fill of the chosen shapes, the uppermost first. */
export function PaintsPart({ editor, words, ids, look }: SomeProps & { look: Look }) {
  const { paints = [] } = look;
  const set = (change: (now: readonly Paint[]) => readonly Paint[], group?: string): void => {
    editor.edit(
      (page) =>
        patched(page, ids, (thing) =>
          thing.kind === 'shape'
            ? {
                ...thing,
                look: { ...thing.look, paints: soundPaints(change(thing.look.paints ?? [])) },
              }
            : thing,
        ),
      group === undefined ? {} : { group: `paint ${group}` },
    );
  };
  const setOne = (i: number, change: (now: Paint) => Paint, group?: string): void =>
    set(
      (now) => now.map((paint, j) => (i === j ? change(paint) : paint)),
      group === undefined ? undefined : `${String(i)} ${group}`,
    );
  const { paintKinds } = words;
  return (
    <section className={s['part']} aria-label={words.paints}>
      <div className={s['head']}>
        <h3 className={s['title']}>{words.paints}</h3>
        {paints.length >= MOST_PAINTS ? null : (
          <ToolButton
            icon={<PlusIcon />}
            label={words.addPaint}
            onClick={() => set((now) => [...now, begun(look.fill)])}
          />
        )}
      </div>
      {paints
        .map((paint, i) => (
          <div
            key={words.paint(i + 1)}
            role="group"
            aria-label={words.paint(i + 1)}
            className={s['paint']}
          >
            <div className={s['layer']}>
              <ChooseRow
                label={words.paintKind}
                value={paint.as}
                options={PAINT_KINDS.map((kind) => [kind, paintKinds[kind]] as const)}
                onChange={(as) => setOne(i, (now) => turnedInto(now, as, look.fill))}
              />
              {isBlend(paint) && paint.stops.length < MOST_STOPS ? (
                <ToolButton
                  icon={<PlusIcon />}
                  label={words.addStop}
                  onClick={() => setOne(i, (now) => ({ ...now, stops: withStop(now) }))}
                />
              ) : null}
              <ToolButton
                icon={<TrashIcon />}
                label={words.removePaint(i + 1)}
                onClick={() => set((now) => now.toSpliced(i, 1))}
              />
            </div>
            <PaintRows
              words={words}
              paint={paint}
              onChange={(change, group) => setOne(i, change, group)}
            />
          </div>
        ))
        .toReversed()}
    </section>
  );
}
