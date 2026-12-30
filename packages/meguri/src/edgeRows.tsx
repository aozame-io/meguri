/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Look, Shape } from '@meguri-dev/core';
import {
  canRound,
  cornerRadius,
  MOST_SHADE,
  patched,
  SHADE,
  withRadius,
} from '@meguri-dev/core/internal';

import { ColorRow, NumberRow } from './fields';
import type { SomeProps } from './formatParts';
import { LengthRow } from './lengthRow';

import s from './panel.module.css';

/** How round the corners are and what the shadow looks like, where there are any. */
export function EdgeRows({
  editor,
  commands,
  words,
  ids,
  look,
  shape,
}: SomeProps & { commands: Commands; look: Look; shape: Shape }) {
  const shade = look.shade ?? SHADE;
  /** Each of the chosen shapes keeps what is not changed. */
  const cast = (change: Partial<typeof SHADE>): void => {
    editor.edit(
      (page) =>
        patched(page, ids, (thing) =>
          thing.kind === 'shape'
            ? {
                ...thing,
                look: { ...thing.look, shade: { ...(thing.look.shade ?? SHADE), ...change } },
              }
            : thing,
        ),
      { group: `shade-${Object.keys(change).join('-')}` },
    );
  };
  return (
    <>
      {look.rounded && canRound(shape.shape) ? (
        <LengthRow
          {...{ editor, commands, words }}
          part="radius"
          label={words.cornerRadius}
          value={cornerRadius(shape)}
          min={0}
          unit="px"
          onChange={(radius) =>
            editor.edit((page) => withRadius(page, ids, radius), { group: 'radius' })
          }
        />
      ) : null}
      {look.shadow ? (
        <>
          <ColorRow
            label={words.shadowColor}
            value={shade.color}
            onChange={(color) => cast({ color: color ?? SHADE.color })}
            words={words}
          />
          <NumberRow
            label={words.shadowOpacity}
            value={shade.opacity * 100}
            min={0}
            max={100}
            step={5}
            unit="%"
            onChange={(percent) => cast({ opacity: percent / 100 })}
          />
          <div className={s['pairs']}>
            <NumberRow
              label={words.shadowX}
              value={shade.x}
              min={-MOST_SHADE}
              max={MOST_SHADE}
              onChange={(x) => cast({ x })}
            />
            <NumberRow
              label={words.shadowY}
              value={shade.y}
              min={-MOST_SHADE}
              max={MOST_SHADE}
              onChange={(y) => cast({ y })}
            />
          </div>
          <NumberRow
            label={words.shadowBlur}
            value={shade.blur}
            min={0}
            max={MOST_SHADE}
            onChange={(blur) => cast({ blur })}
          />
        </>
      ) : null}
    </>
  );
}
