/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Shape } from '@meguri-dev/core';
import { canStack, MOST_COLUMNS, MOST_GAP } from '@meguri-dev/core/internal';
import { withColumns, withSquares } from '@meguri-dev/core/later';

import { Choice } from '#najimu-ui';

import { NumberRow } from './fields';
import { Fold } from './fold';
import type { SomeProps } from './formatParts';

import s from './panel.module.css';

const SHARES = [
  [
    'columns',
    'showColumns',
    [
      ['count', 'columnCount', 1, MOST_COLUMNS],
      ['gap', 'columnGap', 0, MOST_GAP],
      ['margin', 'columnMargin', 0, MOST_GAP],
    ],
  ],
  [
    'rows',
    'showRows',
    [
      ['count', 'rowCount', 1, MOST_COLUMNS],
      ['gap', 'rowGap', 0, MOST_GAP],
      ['margin', 'rowMargin', 0, MOST_GAP],
    ],
  ],
] as const;
/** What squares begin with. */
const SQUARE = 8;

/** The columns, rows and squares that a frame is laid out by. */
export function ColumnsPart({ editor, words, ids, shape }: SomeProps & { shape: Shape }) {
  const { columns, rows, squares } = shape;
  const hasSome = [columns, rows, squares].some((one) => one !== undefined);
  if (!canStack(shape) || (!hasSome && !shape.container)) return null;
  return (
    <section className={s['part']} aria-label={words.layoutGuides}>
      <Fold editor={editor} title={words.layoutGuides} isSet={hasSome}>
        {SHARES.map(([as, shows, fields]) => {
          const shares = shape[as];
          return (
            <div key={as} className={s['guides']}>
              <Choice
                type="checkbox"
                checked={shares !== undefined}
                onChange={(on: boolean) =>
                  editor.edit((page) => withColumns(page, { ids, as }, on ? {} : undefined))
                }
              >
                {words[shows]}
              </Choice>
              {shares === undefined
                ? null
                : fields.map(([name, word, min, max]) => (
                    <NumberRow
                      key={name}
                      label={words[word]}
                      value={shares[name]}
                      min={min}
                      max={max}
                      onChange={(value) => {
                        editor.edit((page) => withColumns(page, { ids, as }, { [name]: value }), {
                          group: `${as} ${name}`,
                        });
                      }}
                    />
                  ))}
            </div>
          );
        })}
        <div className={s['guides']}>
          <Choice
            type="checkbox"
            checked={squares !== undefined}
            onChange={(on: boolean) =>
              editor.edit((page) => withSquares(page, ids, on ? SQUARE : undefined))
            }
          >
            {words.showSquares}
          </Choice>
          {squares === undefined ? null : (
            <NumberRow
              label={words.squareSize}
              value={squares}
              min={1}
              max={MOST_GAP}
              onChange={(size) => {
                editor.edit((page) => withSquares(page, ids, size), { group: 'squares' });
              }}
            />
          )}
        </div>
      </Fold>
    </section>
  );
}
