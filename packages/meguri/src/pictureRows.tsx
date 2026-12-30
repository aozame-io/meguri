/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { PAINT_FITS, pictureIn, PICTURES, type Paint } from '@meguri-dev/core/internal';

import { useRef } from '#jsx';
import { Button } from '#najimu-ui';

import { filesOf, type FieldEvent } from './events';
import { ChooseRow, NumberRow } from './fields';
import type { PaintRowsProps } from './stopRows';

/** Which picture a paint has, how it lies in the shape, and how large it is where it lies there side by side. */
export function PictureRows({ words, paint, onChange }: PaintRowsProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const bring = async ([file]: readonly File[]): Promise<void> => {
    const found = file && (await pictureIn(file, document));
    if (found === undefined) return;
    const { image, width: wide, height: high } = found;
    onChange((now) => ({ ...now, image, wide, high }));
  };
  const set = (change: Partial<Paint>, group: string): void =>
    onChange((now) => ({ ...now, ...change }), group);
  return (
    <>
      <Button size="s" onClick={() => fileRef.current?.click()}>
        {words.choosePicture}
      </Button>
      <input
        ref={fileRef}
        type="file"
        accept={PICTURES}
        hidden
        onChange={(event: FieldEvent) => void bring(filesOf(event))}
      />
      {paint.image === undefined ? null : (
        <ChooseRow
          label={words.paintFit}
          value={paint.fit ?? 'cover'}
          options={[
            ['cover', words.fits.cover],
            ...PAINT_FITS.map(
              (fit) => [fit, fit === 'tile' ? words.tiled : words.fits[fit]] as const,
            ),
          ]}
          onChange={(fit) => set({ fit: fit === 'cover' ? undefined : fit }, 'fit')}
        />
      )}
      {paint.image !== undefined && paint.fit === 'tile' ? (
        <NumberRow
          label={words.tileScale}
          value={(paint.scale ?? 1) * 100}
          min={1}
          max={1000}
          step={5}
          unit="%"
          onChange={(percent) => set({ scale: percent / 100 }, 'scale')}
        />
      ) : null}
    </>
  );
}
