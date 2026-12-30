/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Color, Commands, Look } from '@meguri-dev/core';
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
import { begun, FIRST, turnedInto, withStop } from './paintTurns';
import { PictureRows } from './pictureRows';
import { restIf } from './rest';
import { ShapeFillRows } from './shapeFillRows';
import { sourcesIn, type Sources } from './sourcesIn';
import { StackTools } from './stackTools';
import { GrainRows, StopRows, type PaintRowsProps } from './stopRows';

import s from './panel.module.css';

function PaintRows({
  words,
  paint,
  onChange,
  sources,
}: PaintRowsProps & { sources: Sources | undefined }) {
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
      ) : as === 'shape' && sources !== undefined ? (
        <ShapeFillRows words={words} paint={paint} onChange={onChange} sources={sources} />
      ) : isGradient ? (
        <StopRows words={words} paint={paint} onChange={onChange} />
      ) : as === 'grain' ? (
        <GrainRows words={words} paint={paint} onChange={onChange} />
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
      {isGradient || ['color', 'picture', 'shape'].includes(as) ? null : (
        <NumberRow
          label={words.patternGap}
          value={gap}
          min={1}
          max={1000}
          unit="px"
          onChange={(next) => set({ gap: next }, 'gap')}
        />
      )}
      {isGradient || ['color', 'checks', 'picture', 'shape'].includes(as) ? null : (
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
  /** With nothing in it, it shows only among all the settings. */
  isRest?: boolean;
  title: string;
  paints: readonly Paint[];
  /** What the first one begins with. */
  color: Color | undefined;
  onChange: (change: (now: readonly Paint[]) => readonly Paint[], group?: string) => void;
  /** Which of them is pulled on the drawing, and what the button for that does. Left out, there is none. */
  /** For a pattern that is made of another shape. Left out, there is no such kind. */
  sources?: Sources | undefined;
  pull?: { pulled: number | undefined; onPull: (at: number) => void } | undefined;
};
/** Paints one over the other, the uppermost first. */
export function PaintStack(props: PaintStackProps) {
  const { words, title, paints, color, onChange, sources, pull } = props;
  const setOne = (i: number, change: (now: Paint) => Paint, group?: string): void =>
    onChange(
      (now) => now.map((paint, j) => (i === j ? change(paint) : paint)),
      group === undefined ? undefined : `${String(i)} ${group}`,
    );
  const { paintKinds } = words;
  return (
    <section
      className={s['part']}
      aria-label={title}
      {...restIf(props.isRest === true && paints.length === 0)}
    >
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
                options={PAINT_KINDS.filter(
                  (kind) => kind !== 'shape' || sources !== undefined,
                ).map((kind) => [kind, paintKinds[kind]] as const)}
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
              sources={sources}
              onChange={(change, group) => setOne(i, change, group)}
            />
            {(isBlend(paint) || paint.as === 'grain') && paint.stops.length < MOST_STOPS ? (
              <Button
                size="s"
                onClick={() =>
                  setOne(i, (now) => ({
                    ...now,
                    stops: isBlend(now) ? withStop(now) : [...now.stops, { at: 1, color: FIRST }],
                  }))
                }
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
  const blended = commands.blended()?.index;
  const pulled = blended === 'widths' ? undefined : blended;
  return (
    <PaintStack
      words={words}
      title={words.paints}
      isRest
      paints={look.paints ?? []}
      color={look.fill}
      sources={sourcesIn(editor, commands, words)}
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
