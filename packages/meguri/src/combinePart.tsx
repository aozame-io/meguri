/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';
import { type Combine, COMBINES } from '@meguri-dev/core/internal';

import { useState } from '#jsx';
import { Muted, ToolButton } from '#najimu-ui';

import type { DiagramWords } from './words';

import s from './panel.module.css';

/** A square at the upper left with a round form before it, and of them what is left. */
const DRAWINGS: Readonly<Record<Combine, { filled: string; left?: string }>> = {
  unite: { filled: 'M2 2h8v4a4 4 0 1 1-4 4H2Z' },
  subtract: { filled: 'M2 2h8v4a4 4 0 0 0-4 4H2Z', left: 'M10 6a4 4 0 1 1-4 4' },
  intersect: { filled: 'M10 6v4H6a4 4 0 0 1 4-4Z', left: 'M10 6V2H2v8h4M10 6a4 4 0 1 1-4 4' },
  exclude: { filled: 'M2 2h8v4a4 4 0 0 0-4 4H2ZM10 6a4 4 0 1 1-4 4h4Z' },
};

/** Makes one shape of several chosen ones. */
export function CombinePart({ commands, words }: { commands: Commands; words: DiagramWords }) {
  const [isEmpty, setIsEmpty] = useState(false);
  if (!commands.canCombine()) return null;
  return (
    <section className={s['part']} aria-label={words.combine}>
      <h3 className={s['title']}>{words.combine}</h3>
      <div className={s['tools']}>
        {COMBINES.map((how) => (
          <ToolButton
            key={how}
            icon={
              <svg width="1em" height="1em" viewBox="0 0 16 16" aria-hidden="true">
                <path d={DRAWINGS[how].filled} fill="currentColor" />
                <path d={DRAWINGS[how].left ?? ''} fill="none" stroke="currentColor" />
              </svg>
            }
            label={words.combines[how]}
            onClick={() => setIsEmpty(!commands.combine(how))}
          />
        ))}
      </div>
      <div role="status">{isEmpty ? <Muted>{words.nothingLeft}</Muted> : null}</div>
    </section>
  );
}
