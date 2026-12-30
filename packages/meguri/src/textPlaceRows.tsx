/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { TextLook } from '@meguri-dev/core';
import { AWAY } from '@meguri-dev/core/internal';

import { Choice } from '#najimu-ui';

import { ChooseRow, ColorRow, NumberRow } from './fields';
import type { SomeProps } from './formatParts';

/** From the upper left corner on, line by line. */
const PLACES = [
  ['above-left', -1, -1],
  ['above', 0, -1],
  ['above-right', 1, -1],
  ['left', -1, 0],
  ['on', 0, 0],
  ['right', 1, 0],
  ['below-left', -1, 1],
  ['below', 0, 1],
  ['below-right', 1, 1],
] as const;
export type TextPlace = (typeof PLACES)[number][0];

const WAYS = ['across', 'vertical-rl', 'vertical-lr', 'rtl', 'up', 'along'] as const;
/** Halfway: over the top of a closed form. */
const HALF = 0.5;

type TextPlaceRowsProps = Pick<SomeProps, 'words'> & {
  look: TextLook;
  /** Whether it stands in a shape, and that is no lane, whose text is its title. */
  hasPlace: boolean;
  /** Whether it stands on a line. */
  isOnLine: boolean;
  set: (change: Partial<TextLook>, group?: string) => void;
};
type AlongRowsProps = Pick<TextPlaceRowsProps, 'words' | 'look' | 'set'> & { along: number };
/** Where a text is that goes along a line. */
function AlongRows({ words, look, along, set }: AlongRowsProps) {
  return (
    <>
      <NumberRow
        label={words.alongAt}
        value={Math.round(along * 100)}
        min={0}
        max={100}
        step={5}
        unit="%"
        onChange={(percent) => set({ along: percent / 100 }, 'along')}
      />
      <NumberRow
        label={words.alongAway}
        value={look.alongAway ?? AWAY}
        min={-1000}
        max={1000}
        unit="px"
        onChange={(alongAway) => set({ alongAway }, 'alongAway')}
      />
      <Choice
        type="checkbox"
        checked={look.alongOther === true}
        onChange={(on: boolean) => set({ alongOther: on ? true : undefined })}
      >
        {words.alongOther}
      </Choice>
    </>
  );
}
/** Where the text of a shape stands, which way it runs, and what is behind it. */
export function TextPlaceRows({ words, look, hasPlace, isOnLine, set }: TextPlaceRowsProps) {
  const { beside } = look;
  const now = PLACES.find(([, x, y]) => x === beside.x && y === beside.y)?.[0] ?? 'on';
  const move = (to: TextPlace): void => {
    const [, x, y] = PLACES.find(([name]) => name === to) ?? PLACES[4];
    set({
      beside: { x, y },
      // Beside the shape it begins at the edge that it is next to
      align: x === 0 ? 'center' : x < 0 ? 'right' : 'left',
      justified: undefined,
      valign: y === 0 ? 'middle' : y < 0 ? 'bottom' : 'top',
    });
  };
  return (
    <>
      {hasPlace ? (
        <>
          <ChooseRow
            label={words.textPlace}
            value={now}
            options={PLACES.map(([name]) => [name, words.textPlaces[name]])}
            onChange={move}
          />
          <ChooseRow
            label={words.textRuns}
            value={
              look.along === undefined
                ? look.sideways
                  ? 'up'
                  : (look.direction ?? 'across')
                : 'along'
            }
            options={WAYS.map((way) => [way, words.textWays[way]])}
            onChange={(way) =>
              set({
                sideways: way === 'up',
                direction: way === 'up' || way === 'across' || way === 'along' ? undefined : way,
                along: way === 'along' ? HALF : undefined,
              })
            }
          />
          {look.along === undefined ? (
            <Choice
              type="checkbox"
              checked={look.wraps}
              onChange={(wraps: boolean) => set({ wraps })}
            >
              {words.wraps}
            </Choice>
          ) : null}
        </>
      ) : null}
      {isOnLine ? (
        <Choice
          type="checkbox"
          checked={look.along !== undefined}
          onChange={(on: boolean) => set({ along: on ? HALF : undefined })}
        >
          {words.textWays.along}
        </Choice>
      ) : null}
      {look.along !== undefined && (hasPlace || isOnLine) ? (
        <AlongRows words={words} look={look} along={look.along} set={set} />
      ) : null}
      {look.along === undefined ? (
        <>
          <ColorRow
            words={words}
            label={words.textBack}
            value={look.back}
            standard="#ffffff"
            onChange={(back) => set({ back }, 'textBack')}
          />
          <ColorRow
            words={words}
            label={words.textEdge}
            value={look.edge}
            standard="#000000"
            onChange={(edge) => set({ edge }, 'textEdge')}
          />
        </>
      ) : null}
    </>
  );
}
