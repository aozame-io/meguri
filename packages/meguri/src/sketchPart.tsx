/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { sure, type Editor } from '@meguri-dev/core';
import { Color, HARDEST, WIDEST, type Sketching } from '@meguri-dev/core/internal';

import { Choice, Heading, Muted } from '#najimu-ui';

import { ColorRow, NumberRow } from './fields';
import { keepSketching } from './keptSketching';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type BrushProps = {
  words: DiagramWords;
  sketching: Sketching;
  set: (change: Partial<Sketching>) => void;
};
function BrushRows({ words, sketching, set }: BrushProps) {
  return (
    <>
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
    </>
  );
}

/** How the hand draws, or rubs out, while it does. */
export function SketchPart({ editor, words }: { editor: Editor; words: DiagramWords }) {
  const { tool, fixed, sketching } = editor.state();
  if ((tool !== 'freehand' && tool !== 'eraser' && tool !== 'bucket') || fixed) return null;
  const set = (change: Partial<Sketching>): void => {
    const next = { ...sketching, ...change };
    keepSketching(next);
    editor.set({ sketching: next });
  };
  return (
    <section className={s['part']} aria-label={words[tool]}>
      <Heading level={3} className={s['title']}>
        {words[tool]}
      </Heading>
      {tool === 'bucket' ? (
        <>
          <ColorRow
            label={words.bucketColor}
            value={sketching.paint}
            words={words}
            onChange={(color) => {
              if (color !== undefined) set({ paint: sure(Color, color) });
            }}
          />
          <Muted>{words.bucketHow}</Muted>
        </>
      ) : (
        <>
          <Choice
            type="checkbox"
            checked={sketching.onlyPen}
            onChange={(onlyPen: boolean) => set({ onlyPen })}
          >
            {words.onlyPen}
          </Choice>
          {tool === 'eraser' ? (
            <NumberRow
              label={words.eraserWidth}
              value={sketching.eraser}
              min={1}
              max={WIDEST}
              onChange={(eraser) => set({ eraser })}
            />
          ) : (
            <BrushRows words={words} sketching={sketching} set={set} />
          )}
        </>
      )}
    </section>
  );
}
