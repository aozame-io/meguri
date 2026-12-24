/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';

import { ColorRow } from './fields';
import { swatchesOf } from './swatches';
import type { DiagramWords } from './words';

import s from './panel.module.css';

/** The colors of what is chosen and lies in it. */
export function ColorsPart({ commands, words }: { commands: Commands; words: DiagramWords }) {
  const colors = commands.usedColors();
  if (colors.length === 0) return null;
  return (
    <section className={s['part']} aria-label={words.usedColors}>
      <h3 className={s['title']}>{words.usedColors}</h3>
      {colors.map(({ color, count }, i) => (
        <ColorRow
          // oxlint-disable-next-line react/no-array-index-key -- each keeps its place while its color changes
          key={i}
          label={words.usedColor(i + 1, count)}
          value={color}
          swatches={swatchesOf(words.colorNames)}
          swatchesLabel={words.swatches}
          onChange={(next) => {
            if (next !== undefined) commands.changeUsedColor(i, next);
          }}
        />
      ))}
    </section>
  );
}
