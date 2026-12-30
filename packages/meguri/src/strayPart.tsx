/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';

import { Button, Heading, RowButton } from '#najimu-ui';

import type { DiagramWords } from './words';

import s from './panel.module.css';

/** More would only be a long list. */
const SHOWN = 20;
/** The colors that look like a style and do not go by it. A press lets them. Not there while there are none. */
export function StrayPart({ commands, words }: { commands: Commands; words: DiagramWords }) {
  const all = commands.strayColors();
  if (all.length === 0) return null;
  return (
    <section className={s['part']} aria-label={words.strayColors}>
      <Heading level={3} className={s['title']}>
        {words.strayColors}
      </Heading>
      <ul className={s['problems']}>
        {all.slice(0, SHOWN).map((stray) => (
          <li key={`${stray.color} ${stray.style.id}`}>
            <RowButton
              size="s"
              title={
                <span className={s['compared']}>
                  <span className={s['swatch']} style={{ background: stray.color }} />
                  <span className={s['swatch']} style={{ background: stray.style.color }} />
                  {words.strayColor(stray.color, stray.style.name, stray.at.length)}
                </span>
              }
              onClick={() => commands.styleStrays([stray])}
            />
          </li>
        ))}
      </ul>
      <Button onClick={() => commands.styleStrays()}>{words.styleStrays}</Button>
    </section>
  );
}
