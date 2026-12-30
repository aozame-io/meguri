/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { TILE_OFFSETS, type Paint } from '@meguri-dev/core/internal';

import { Button } from '#najimu-ui';

import { ChooseRow, NumberRow } from './fields';
import type { Sources } from './sourcesIn';
import type { PaintRowsProps } from './stopRows';

/** Which other shape is the pattern, and how it lies there again and again. */
export function ShapeFillRows({
  words,
  paint,
  onChange,
  sources,
}: PaintRowsProps & { sources: Sources }) {
  const { from, scale = 1, gap = 0, gapDown = 0, offset } = paint;
  const set = (change: Partial<Paint>, group?: string): void =>
    onChange((now) => ({ ...now, ...change }), group);
  const isThere = from === undefined || sources.all.some(([id]) => id === from);
  const NONE = '';
  return (
    <>
      <Button
        size="s"
        aria-pressed={sources.isPicking}
        onClick={() => {
          if (sources.isPicking) sources.end();
          else sources.pick((id) => set({ from: id }));
        }}
      >
        {sources.isPicking ? words.pickingSource : words.pickSource}
      </Button>
      <ChooseRow
        label={words.patternSource}
        value={from ?? NONE}
        options={[
          ...(from === undefined ? [[NONE, words.noSource] as const] : []),
          ...(isThere ? [] : [[from, words.otherSource] as const]),
          ...sources.all,
        ]}
        onChange={(id) => {
          const found = sources.all.find(([one]) => one === id);
          if (found !== undefined) set({ from: found[0] });
        }}
      />
      <NumberRow
        label={words.tileScale}
        value={Math.round(scale * 100)}
        min={1}
        max={1000}
        step={5}
        unit="%"
        onChange={(percent) => set({ scale: percent / 100 }, 'scale')}
      />
      <NumberRow
        label={words.tileGapX}
        value={gap}
        min={0}
        max={1000}
        unit="px"
        onChange={(next) => set({ gap: next }, 'gap')}
      />
      <NumberRow
        label={words.tileGapY}
        value={gapDown}
        min={0}
        max={1000}
        unit="px"
        onChange={(next) => set({ gapDown: next }, 'gapDown')}
      />
      <ChooseRow
        label={words.tileOffset}
        value={offset ?? 'none'}
        options={(['none', ...TILE_OFFSETS] as const).map((one) => [one, words.tileOffsets[one]])}
        onChange={(one) => set({ offset: one === 'none' ? undefined : one })}
      />
    </>
  );
}
