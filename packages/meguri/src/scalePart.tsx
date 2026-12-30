/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';

import { useState } from '#jsx';
import { Button, Heading, Muted } from '#najimu-ui';

import { NumberRow } from './fields';
import type { DiagramWords } from './words';

import s from './panel.module.css';

/** While the handles take lines and letters along: the same by a number. */
export function ScalePart({ commands, words }: { commands: Commands; words: DiagramWords }) {
  const [percent, setPercent] = useState(200);
  if (!commands.isScaling()) return null;
  return (
    <section className={s['part']} aria-label={words.scalePart}>
      <Heading level={3} className={s['title']}>
        {words.scalePart}
      </Heading>
      <Muted>{words.scaleHint}</Muted>
      <NumberRow
        label={words.scalePercent}
        value={percent}
        min={1}
        max={10_000}
        unit="%"
        onChange={setPercent}
      />
      <div className={s['tools']}>
        <Button size="s" onClick={() => commands.scaleBy(percent / 100)}>
          {words.scale}
        </Button>
        <Button size="s" onClick={() => commands.scaleWith(false)}>
          {words.endScaling}
        </Button>
      </div>
    </section>
  );
}
