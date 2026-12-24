/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Line, Passage } from '@meguri-dev/core';
import {
  isPlayable,
  LONGEST_PASSAGE,
  PASSAGE_SIDES,
  PASSAGE_TIME,
  PASSAGES,
  patched,
  soundTime,
} from '@meguri-dev/core/internal';

import { ChooseRow, NumberRow } from './fields';
import type { SomeProps } from './formatParts';

import s from './panel.module.css';

/** How the screen that a line leads to takes the place of the last one while the screens are tried. */
export function PassagePart({ editor, words, ids, line }: SomeProps & { line: Line }) {
  if (line.from.thing === undefined || line.to.thing === undefined) return null;
  const { passage } = line;
  if (passage === undefined && !isPlayable(editor.diagram(), editor.page())) return null;
  const set = (change: Partial<Passage> | undefined, group?: string): void => {
    editor.edit(
      (page) =>
        patched(page, ids, (thing) =>
          thing.kind === 'line'
            ? {
                ...thing,
                passage: change && {
                  ...(thing.passage ?? { as: 'fade', time: PASSAGE_TIME }),
                  ...change,
                },
              }
            : thing,
        ),
      group === undefined ? {} : { group },
    );
  };
  const isOver = passage?.as === 'over';
  return (
    <section className={s['part']} aria-label={words.passage}>
      <h3 className={s['title']}>{words.passage}</h3>
      <ChooseRow
        label={words.passageAs}
        value={passage?.as ?? 'none'}
        options={(['none', ...PASSAGES] as const).map((as) => [as, words.passages[as]] as const)}
        onChange={(to) => {
          const as = PASSAGES.find((one) => one === to);
          set(as && { as, side: undefined });
        }}
      />
      {passage === undefined ? null : (
        <>
          {passage.as === 'fade' ? null : (
            <ChooseRow
              label={isOver ? words.passageStands : words.passageFrom}
              value={passage.side ?? (isOver ? 'middle' : 'right')}
              options={(isOver ? (['middle', ...PASSAGE_SIDES] as const) : PASSAGE_SIDES).map(
                (side) => [side, words.passageSides[side]] as const,
              )}
              onChange={(to) => set({ side: PASSAGE_SIDES.find((side) => side === to) })}
            />
          )}
          <NumberRow
            label={words.passageTime}
            value={passage.time}
            min={0}
            max={LONGEST_PASSAGE}
            step={50}
            unit="ms"
            onChange={(time) => set({ time: soundTime(time) }, 'passage time')}
          />
        </>
      )}
    </section>
  );
}
