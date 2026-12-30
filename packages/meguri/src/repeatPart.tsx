/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Shape } from '@meguri-dev/core';
import {
  canRepeat,
  FARTHEST_REPEAT,
  MOST_REPEATS,
  type Repeat,
  withRepeat,
} from '@meguri-dev/core/internal';

import { Button, Choice } from '#najimu-ui';

import { ChooseRow, NumberRow } from './fields';
import { Fold } from './fold';
import type { SomeProps } from './formatParts';

import s from './panel.module.css';

const WAYS = ['once', 'rows', 'ring'] as const;
const GAP = 20;
/** What it begins with: some that are all seen beside each other. */
const begun = (how: Repeat['how'], { width, height }: Shape['box']): Repeat =>
  how === 'rows'
    ? { how, across: 3, down: 1, gapX: GAP, gapY: GAP }
    : { how, count: 8, radius: Math.round(Math.max(width, height) * 1.5) };

type RepeatPartProps = SomeProps & { commands: Commands; shape: Shape };
/** How often a shape is drawn, and where: changing the first one changes them all. */
export function RepeatPart({ editor, commands, words, ids, shape }: RepeatPartProps) {
  if (!canRepeat(shape)) return null;
  const { repeats } = shape;
  const set = (repeat: Repeat | undefined, group?: string): void =>
    editor.edit((page) => withRepeat(page, ids, repeat), group === undefined ? {} : { group });
  const row = (
    label: string,
    value: number,
    [min, max]: readonly [min: number, max: number],
    next: (value: number) => Repeat,
  ) => (
    <NumberRow
      key={label}
      label={label}
      value={value}
      min={min}
      max={max}
      onChange={(to) => set(next(to), `repeat ${label}`)}
    />
  );
  const far = [-FARTHEST_REPEAT, FARTHEST_REPEAT] as const;
  return (
    <section className={s['part']} aria-label={words.repeat}>
      <Fold editor={editor} title={words.repeat} isSet={repeats !== undefined}>
        <ChooseRow
          label={words.repeatWay}
          value={repeats?.how ?? 'once'}
          options={WAYS.map((way) => [way, words.repeatWays[way]])}
          onChange={(way) => set(way === 'once' ? undefined : begun(way, shape.box))}
        />
        {repeats?.how === 'rows' ? (
          <>
            {row(words.repeatAcross, repeats.across, [1, MOST_REPEATS], (across) => ({
              ...repeats,
              across,
            }))}
            {row(words.repeatDown, repeats.down, [1, MOST_REPEATS], (down) => ({
              ...repeats,
              down,
            }))}
            {row(words.repeatGapX, repeats.gapX, far, (gapX) => ({ ...repeats, gapX }))}
            {row(words.repeatGapY, repeats.gapY, far, (gapY) => ({ ...repeats, gapY }))}
            {row(words.repeatTurn, repeats.turn ?? 0, [-360, 360], (turn) => ({
              ...repeats,
              turn,
            }))}
            {row(words.repeatSize, Math.round((repeats.size ?? 1) * 100), [10, 200], (percent) => ({
              ...repeats,
              size: percent / 100,
            }))}
          </>
        ) : null}
        {repeats?.how === 'ring' ? (
          <>
            {row(words.repeatCount, repeats.count, [2, MOST_REPEATS], (count) => ({
              ...repeats,
              count,
            }))}
            {row(words.repeatRadius, repeats.radius, far, (radius) => ({ ...repeats, radius }))}
            <Choice
              type="checkbox"
              checked={repeats.upright === true}
              onChange={(on: boolean) => set({ ...repeats, upright: on ? true : undefined })}
            >
              {words.repeatUpright}
            </Choice>
          </>
        ) : null}
        {repeats === undefined ? null : (
          <Button onClick={() => commands.endRepeat()}>{words.endRepeat}</Button>
        )}
      </Fold>
    </section>
  );
}
