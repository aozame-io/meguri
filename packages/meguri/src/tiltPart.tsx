/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Shape } from '@meguri-dev/core';
import { canRepeat, FARTHEST_TILT, FLAT, withTilt, type Tilt } from '@meguri-dev/core/internal';

import { NumberRow } from './fields';
import { Fold } from './fold';
import type { SomeProps } from './formatParts';

import s from './panel.module.css';

const FIELDS = [
  { name: 'x', most: 360, unit: '°' },
  { name: 'y', most: 360, unit: '°' },
  { name: 'depth', most: FARTHEST_TILT, unit: 'px' },
  { name: 'camera', most: FARTHEST_TILT * 4, unit: 'px' },
] as const satisfies readonly { name: keyof Tilt; most: number; unit: string }[];

type TiltPartProps = SomeProps & { shape: Shape };
/** How a shape is turned in space, with all that lies in it. */
export function TiltPart({ editor, words, ids, shape }: TiltPartProps) {
  if (!canRepeat(shape)) return null;
  const { tilt } = shape;
  const now = tilt ?? FLAT;
  // Where nothing is turned, there is nothing to look at from nearer or farther away
  const fields = FIELDS.filter(({ name }) => tilt !== undefined || name !== 'camera');
  return (
    <section className={s['part']} aria-label={words.tilt}>
      <Fold editor={editor} title={words.tilt} isSet={tilt !== undefined}>
        {fields.map(({ name, most, unit }) => (
          <NumberRow
            key={name}
            label={words.tiltFields[name]}
            value={now[name]}
            min={name === 'camera' ? 0 : -most}
            max={most}
            unit={unit}
            onChange={(value) =>
              editor.edit((page) => withTilt(page, ids, { ...now, [name]: value }), {
                group: `tilt ${name}`,
              })
            }
          />
        ))}
      </Fold>
    </section>
  );
}
