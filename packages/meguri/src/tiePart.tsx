/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Shape } from '@meguri-dev/core';
import { laneOf, patched, TIE } from '@meguri-dev/core/internal';

import { Button, Heading } from '#najimu-ui';

import { NumberRow } from './fields';
import type { SomeProps } from './formatParts';

import s from './panel.module.css';

const iconOf = (d: string) => (
  <svg
    width="1em"
    height="1em"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
export const BundleIcon = () =>
  iconOf('M1 2C5 2 5 6 8 6s3-4 7-4M1 8h14M1 14c4 0 4-4 7-4s3 4 7 4M8 4v8');
export const UnbundleIcon = () => iconOf('M1 3h14M1 8h14M1 13h14');

/** What a chosen tie holds together. */
export function TiePart({
  editor,
  commands,
  words,
  ids,
  shape,
}: SomeProps & { commands: Commands; shape: Shape }) {
  if (shape.shape !== TIE) return null;
  return (
    <section className={s['part']} aria-label={words.tie}>
      <Heading level={3} className={s['title']}>
        {words.tie}
      </Heading>
      <NumberRow
        label={words.tieSpacing}
        value={laneOf(shape)}
        min={0}
        max={200}
        onChange={(tieSpacing) =>
          editor.edit(
            (page) =>
              patched(page, ids, (thing) =>
                thing.kind === 'shape' && thing.shape === TIE
                  ? { ...thing, params: { ...thing.params, tieSpacing } }
                  : thing,
              ),
            { group: 'tie' },
          )
        }
      />
      <Button size="s" onClick={() => commands.chooseTied()}>
        {words.chooseTied}
      </Button>
      <Button size="s" onClick={() => commands.unbundle()}>
        {words.unbundle}
      </Button>
    </section>
  );
}
