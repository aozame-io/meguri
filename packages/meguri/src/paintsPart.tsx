/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Look } from '@meguri-dev/core';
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

import { PlusIcon } from '#icons';
import { Button, Heading, ToolButton } from '#najimu-ui';

import { ChooseRow, ColorRow, NumberRow } from './fields';
import type { SomeProps } from './formatParts';
import { PictureRows } from './pictureRows';
import { StackTools } from './stackTools';
import { StopRows, type PaintRowsProps } from './stopRows';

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

function PaintRows({ words, paint, onChange }: PaintRowsProps) {
  const { as, stops, gap = GAP, size = SIZE, opacity = 1 } = paint;
  const { across = 0.5, down = 0.5, reach = 1 } = paint;
  const [first] = stops;
  const isGradient = isBlend(paint);
  const set = (change: Partial<Paint>, group: string): void =>
    onChange((now) => ({ ...now, ...change }), group);
  return (
    <>
      {as === 'picture' ? (
        <PictureRows words={words} paint={paint} onChange={onChange} />
      ) : isGradient ? (
        <StopRows words={words} paint={paint} onChange={onChange} />
      ) : (
        <ColorRow
          label={words.stop(1)}
          value={first?.color ?? FIRST}
          words={words}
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
      {isGradient || as === 'color' || as === 'picture' ? null : (
        <NumberRow
          label={words.patternGap}
          value={gap}
          min={1}
          max={1000}
          unit="px"
          onChange={(next) => set({ gap: next }, 'gap')}
        />
      )}
      {isGradient || ['color', 'checks', 'picture'].includes(as) ? null : (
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
      {isGradient && as !== 'linear' ? (
        <>
          <NumberRow
            label={words.paintAcross}
            value={across * 100}
            min={-100}
            max={200}
            step={5}
            unit="%"
            onChange={(percent) => set({ across: percent / 100 }, 'across')}
          />
          <NumberRow
            label={words.paintDown}
            value={down * 100}
            min={-100}
            max={200}
            step={5}
            unit="%"
            onChange={(percent) => set({ down: percent / 100 }, 'down')}
          />
        </>
      ) : null}
      {as === 'radial' || as === 'diamond' ? (
        <NumberRow
          label={words.paintReach}
          value={reach * 100}
          min={5}
          max={400}
          step={5}
          unit="%"
          onChange={(percent) => set({ reach: percent / 100 }, 'reach')}
        />
      ) : null}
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

type PaintStackProps = Pick<SomeProps, 'words'> & {
  title: string;
  paints: readonly Paint[];
  /** What the first one begins with. */
  color: string | undefined;
  onChange: (change: (now: readonly Paint[]) => readonly Paint[], group?: string) => void;
  /** Which of them is pulled on the drawing, and what the button for that does. Left out, there is none. */
  pull?: { pulled: number | undefined; onPull: (at: number) => void } | undefined;
};
/** Paints one over the other, the uppermost first. */
export function PaintStack({ words, title, paints, color, onChange, pull }: PaintStackProps) {
  const setOne = (i: number, change: (now: Paint) => Paint, group?: string): void =>
    onChange(
      (now) => now.map((paint, j) => (i === j ? change(paint) : paint)),
      group === undefined ? undefined : `${String(i)} ${group}`,
    );
  const { paintKinds } = words;
  return (
    <section className={s['part']} aria-label={title}>
      <div className={s['head']}>
        <Heading level={3} className={s['title']}>
          {title}
        </Heading>
        {paints.length >= MOST_PAINTS ? null : (
          <ToolButton
            icon={<PlusIcon />}
            label={words.addPaint}
            onClick={() => onChange((now) => [...now, begun(color)])}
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
                onChange={(as) => setOne(i, (now) => turnedInto(now, as, color))}
              />
              <StackTools
                one={paint}
                at={i}
                top={paints.length - 1}
                labels={{
                  hide: words.hidePaint(i + 1),
                  up: words.raisePaint(i + 1),
                  remove: words.removePaint(i + 1),
                }}
                onChange={onChange}
              />
            </div>
            {isBlend(paint) && pull !== undefined ? (
              <Button size="s" aria-pressed={pull.pulled === i} onClick={() => pull.onPull(i)}>
                {words.pullPaint}
              </Button>
            ) : null}
            <PaintRows
              words={words}
              paint={paint}
              onChange={(change, group) => setOne(i, change, group)}
            />
            {isBlend(paint) && paint.stops.length < MOST_STOPS ? (
              <Button
                size="s"
                onClick={() => setOne(i, (now) => ({ ...now, stops: withStop(now) }))}
              >
                {words.addStop}
              </Button>
            ) : null}
          </div>
        ))
        .toReversed()}
    </section>
  );
}

/** Gradients, patterns and pictures over the fill of the chosen shapes. */
export function PaintsPart({
  editor,
  commands,
  words,
  ids,
  look,
}: SomeProps & { commands: Commands; look: Look }) {
  const pulled = commands.blended()?.index;
  return (
    <PaintStack
      words={words}
      title={words.paints}
      paints={look.paints ?? []}
      color={look.fill}
      onChange={(change, group) => {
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
      }}
      pull={
        ids.length === 1
          ? {
              pulled,
              onPull: (at) => {
                if (pulled === at) commands.endBlending();
                else commands.blend(at);
              },
            }
          : undefined
      }
    />
  );
}
