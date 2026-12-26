/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Shape } from '@meguri-dev/core';
import { canStack, MOST_COLUMNS, MOST_GAP, withColumns } from '@meguri-dev/core/internal';

import { Choice } from '#najimu-ui';

import { NumberRow } from './fields';
import type { SomeProps } from './formatParts';

import s from './panel.module.css';

const ROWS = [
  ['count', 'columnCount', 1, MOST_COLUMNS],
  ['gap', 'columnGap', 0, MOST_GAP],
  ['margin', 'columnMargin', 0, MOST_GAP],
] as const;

/** The columns that a frame is laid out by. */
export function ColumnsPart({ editor, words, ids, shape }: SomeProps & { shape: Shape }) {
  const { columns } = shape;
  if (!canStack(shape) || (columns === undefined && !shape.container)) return null;
  return (
    <section className={s['part']} aria-label={words.columnGuides}>
      <h3 className={s['title']}>{words.columnGuides}</h3>
      <div className={s['checks']}>
        <Choice
          type="checkbox"
          checked={columns !== undefined}
          onChange={(on: boolean) =>
            editor.edit((page) => withColumns(page, ids, on ? {} : undefined))
          }
        >
          {words.showColumns}
        </Choice>
      </div>
      {columns === undefined
        ? null
        : ROWS.map(([name, word, min, max]) => (
            <NumberRow
              key={name}
              label={words[word]}
              value={columns[name]}
              min={min}
              max={max}
              onChange={(value) => {
                editor.edit((page) => withColumns(page, ids, { [name]: value }), {
                  group: `columns ${name}`,
                });
              }}
            />
          ))}
    </section>
  );
}
