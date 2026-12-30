/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';

import { Button, MenuItem } from '#najimu-ui';

import type { DiagramWords } from './words';

import s from './panel.module.css';

type MeaningProps = { commands: Commands; words: DiagramWords };
/** What can be done about the meaning of the chosen things. */
const deedsFor = ({ commands, words }: MeaningProps): (readonly [string, () => void])[] => {
  const makes = commands.canMakeTables();
  return [
    ...(makes === undefined
      ? []
      : [[words.makeMeant[makes], () => commands.makeTables()] as const]),
    ...(commands.canTurnRelation()
      ? [[words.turnRelation, () => commands.turnRelation()] as const]
      : []),
    ...(commands.canFree() ? [[words.freeMeaning, () => commands.free()] as const] : []),
  ];
};

/** Lets what was drawn freely stand for the tables of a database, and be free again. */
export function MeaningPart(props: MeaningProps) {
  const deeds = deedsFor(props);
  return deeds.length === 0 ? null : (
    <section className={s['part']} aria-label={props.words.meaning}>
      {deeds.map(([name, act]) => (
        <Button key={name} onClick={act}>
          {name}
        </Button>
      ))}
    </section>
  );
}
/** The same in the menu of the drawing. */
export function MeaningItems(props: MeaningProps) {
  return (
    <>
      {deedsFor(props).map(([name, act]) => (
        <MenuItem key={name} title={name} onClick={act} />
      ))}
    </>
  );
}
