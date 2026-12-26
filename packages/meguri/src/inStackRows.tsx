/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Shape } from '@meguri-dev/core';
import { patched, withFloats } from '@meguri-dev/core/internal';

import { Choice } from '#najimu-ui';

import { NumberRow } from './fields';
import type { SomeProps } from './formatParts';

import s from './panel.module.css';

/** What a shape does in a frame with auto layout: whether it takes part in that, and how many columns it goes over. */
export function InStackRows({ editor, words, ids, shape }: SomeProps & { shape: Shape }) {
  const home = editor.scene().family.byId.get(shape.parent ?? '');
  const isIn = home?.kind === 'shape' && home.stack !== undefined && shape.placed === undefined;
  if (!isIn) return null;
  const { columns = 1 } = home.stack ?? {};
  return (
    <>
      <div className={s['checks']}>
        <Choice
          type="checkbox"
          checked={shape.floats === true}
          onChange={(on: boolean) => editor.edit((page) => withFloats(page, ids, on))}
        >
          {words.floats}
        </Choice>
      </div>
      {columns < 2 || shape.floats === true ? null : (
        <NumberRow
          label={words.span}
          value={Math.min(columns, shape.span ?? 1)}
          min={1}
          max={columns}
          onChange={(count) =>
            editor.edit(
              (page) =>
                patched(page, ids, (thing) =>
                  thing.kind === 'shape'
                    ? { ...thing, span: count > 1 ? Math.round(count) : undefined }
                    : thing,
                ),
              { group: 'span' },
            )
          }
        />
      )}
    </>
  );
}
