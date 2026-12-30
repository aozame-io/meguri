/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';

import { Heading, ToolButton } from '#najimu-ui';

import { AlignIcon, SwapIcon, type AlignIconName } from './alignIcon';
import { NumberRow } from './fields';
import type { DiagramWords } from './words';

import s from './panel.module.css';

/** The gap that all have, if it is the same. */
const sameIn = (gaps: readonly number[]): number | undefined =>
  gaps.every((gap) => gap === gaps[0]) ? gaps[0] : undefined;
const ALIGNS = [
  ['left', 'center', 'right'],
  ['top', 'middle', 'bottom'],
] as const;

/** Lines several chosen shapes up, and one with what it lies in. */
export function ArrangePart({ commands, words }: { commands: Commands; words: DiagramWords }) {
  const count = commands.inRow();
  if (count < 2 && !commands.hasFrame()) return null;
  const button = (name: AlignIconName, onClick: () => void, disabled = false) => (
    <ToolButton
      key={name}
      icon={<AlignIcon name={name} />}
      label={words.lineUps[name]}
      disabled={disabled}
      onClick={onClick}
    />
  );
  return (
    <section className={s['part']} aria-label={words.lineUp}>
      <Heading level={3} className={s['title']}>
        {words.lineUp}
      </Heading>
      {ALIGNS.map((row) => (
        <div key={row[0]} className={s['tools']}>
          {row.map((to) => button(to, () => commands.align(to)))}
        </div>
      ))}
      {count < 2 ? null : (
        <>
          <div className={s['tools']}>
            {button('spread-x', () => commands.spread('x'), count < 3)}
            {button('spread-y', () => commands.spread('y'), count < 3)}
            {button('size-x', () => commands.sameSize('x'))}
            {button('size-y', () => commands.sameSize('y'))}
            {count === 2 ? (
              <ToolButton
                icon={<SwapIcon />}
                label={words.swapPlaces}
                onClick={() => commands.swapPlaces()}
              />
            ) : null}
          </div>
          {(['x', 'y'] as const).map((axis) => {
            const gaps = commands.gaps(axis);
            return gaps === undefined ? null : (
              <NumberRow
                key={axis}
                label={words.gapBetween[axis]}
                value={sameIn(gaps)}
                min={0}
                onChange={(gap) => commands.space(axis, gap)}
              />
            );
          })}
        </>
      )}
    </section>
  );
}
