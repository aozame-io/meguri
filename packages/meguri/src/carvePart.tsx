/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';

import { useState } from '#jsx';
import { Button, Muted } from '#najimu-ui';

import { NumberRow } from './fields';
import type { DiagramWords } from './words';

import s from './panel.module.css';

/** What else can be made of a form: its line as a form, a larger or a smaller one, and one with fewer points. */
export function CarvePart({ commands, words }: { commands: Commands; words: DiagramWords }) {
  const [by, setBy] = useState(4);
  const [said, setSaid] = useState('');
  const grow = (sign: 1 | -1): void => {
    setSaid(commands.grow(sign * by) ? '' : words.nothingLeft);
  };
  return (
    <>
      <div className={s['tools']}>
        {commands.shapedBy() === 'points' ? (
          <Button
            size="s"
            onClick={() => {
              setSaid(commands.simplify() ? '' : words.noFewer);
            }}
          >
            {words.fewerPoints}
          </Button>
        ) : null}
        {commands.canFormLine() ? (
          <Button size="s" onClick={() => commands.formLine()}>
            {words.lineToForm}
          </Button>
        ) : null}
      </div>
      {commands.canGrow() ? (
        <div role="group" aria-label={words.growForm}>
          <NumberRow label={words.growForm} value={by} min={0.1} max={1000} onChange={setBy} />
          <div className={s['tools']}>
            <Button size="s" onClick={() => grow(1)}>
              {words.growBy}
            </Button>
            <Button size="s" onClick={() => grow(-1)}>
              {words.shrinkBy}
            </Button>
          </div>
        </div>
      ) : null}
      <div role="status">{said === '' ? null : <Muted>{said}</Muted>}</div>
    </>
  );
}
