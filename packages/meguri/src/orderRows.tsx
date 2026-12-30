/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';
import { layoutsHere, ORDERS } from '@meguri-dev/core/internal';

import { Choice } from '#najimu-ui';

import { ChooseRow, NumberRow } from './fields';
import type { DiagramWords } from './words';

const NONE = 'none';

/** How a container finds places by itself for what lies in it. */
export function OrderRows({ commands, words }: { commands: Commands; words: DiagramWords }) {
  const { canOrder, now } = commands.ordering();
  if (!canOrder) return null;
  const here = layoutsHere();
  const ways = ORDERS.filter((name) => here.includes(name) || name === now?.by);
  return (
    <>
      <ChooseRow
        label={words.orderInside}
        value={now?.by ?? NONE}
        options={[
          [NONE, words.noOrder],
          ...ways.map((name) => [name, words.layouts[name]] as const),
        ]}
        onChange={(to) => {
          const by = ORDERS.find((name) => name === to);
          commands.orderInside(by && { by });
        }}
      />
      {now === undefined ? null : (
        <>
          <NumberRow
            label={words.layoutGap}
            value={now.gap}
            min={0}
            max={1000}
            step={10}
            onChange={(gap) => commands.orderInside({ gap })}
          />
          <Choice
            type="checkbox"
            checked={now.isTurned}
            onChange={(isTurned: boolean) => commands.orderInside({ isTurned })}
          >
            {words.layoutTurned}
          </Choice>
        </>
      )}
    </>
  );
}
