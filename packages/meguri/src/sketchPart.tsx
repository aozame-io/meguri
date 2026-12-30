/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Editor } from '@meguri-dev/core';
import { HARDEST, WIDEST, type Sketching } from '@meguri-dev/core/internal';

import { Choice, Heading } from '#najimu-ui';

import { NumberRow } from './fields';
import { keepSketching } from './keptSketching';
import type { DiagramWords } from './words';

import s from './panel.module.css';

/** How the hand draws, while it does. */
export function SketchPart({ editor, words }: { editor: Editor; words: DiagramWords }) {
  const { tool, fixed, sketching } = editor.state();
  if (tool !== 'freehand' || fixed) return null;
  const set = (change: Partial<Sketching>): void => {
    const next = { ...sketching, ...change };
    keepSketching(next);
    editor.set({ sketching: next });
  };
  return (
    <section className={s['part']} aria-label={words.freehand}>
      <Heading level={3} className={s['title']}>
        {words.freehand}
      </Heading>
      <Choice
        type="checkbox"
        checked={sketching.onlyPen}
        onChange={(onlyPen: boolean) => set({ onlyPen })}
      >
        {words.onlyPen}
      </Choice>
      <Choice
        type="checkbox"
        checked={sketching.brush}
        onChange={(brush: boolean) => set({ brush })}
      >
        {words.brush}
      </Choice>
      {sketching.brush ? (
        <>
          <NumberRow
            label={words.brushWidth}
            value={sketching.width}
            min={1}
            max={WIDEST}
            onChange={(width) => set({ width })}
          />
          <NumberRow
            label={words.brushPressure}
            value={sketching.pressure}
            min={0}
            max={HARDEST}
            onChange={(pressure) => set({ pressure })}
          />
        </>
      ) : null}
    </section>
  );
}
