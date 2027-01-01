/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';

import { Button, Choice, Heading, MenuItem } from '#najimu-ui';

import { keysOf } from './keyNames';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type MindProps = { commands: Commands; words: DiagramWords };
type Deed = readonly [name: string, keys: string | undefined, act: () => void];

function deedsFor({ commands, words }: MindProps): readonly Deed[] {
  const now = commands.mind();
  if (now === undefined) return [];
  const fold: Deed = [
    now.isFolded ? words.openBranch : words.foldBranch,
    keysOf('foldBranch').keys,
    () => void commands.foldBranch(),
  ];
  return [
    [words.addBranch, keysOf('addBranch').keys, () => commands.addChild()],
    ...(now.isRoot
      ? []
      : [[words.addBeside, keysOf('addBeside').keys, () => commands.addSibling()] as const]),
    ...(now.canFold ? [fold] : []),
  ];
}

/** What a shape of a mind map has of its own: it says the keys too, as most of it is done by them. */
export function MindPart(props: MindProps) {
  const { commands, words } = props;
  const deeds = deedsFor(props);
  if (deeds.length === 0) return null;
  return (
    <section className={s['part']} aria-label={words.mind}>
      <Heading level={3} className={s['title']}>
        {words.mind}
      </Heading>
      {deeds.map(([name, keys, act]) => (
        <Button key={name} onClick={act}>
          {keys === undefined ? name : `${name} (${keys})`}
        </Button>
      ))}
      <Choice type="checkbox" checked onChange={() => commands.setMind(false)}>
        {words.mindKept}
      </Choice>
    </section>
  );
}
/** The same in the menu of the drawing, and the way to make a shape the middle of a new one. */
export function MindItems(props: MindProps) {
  const { commands, words } = props;
  return (
    <>
      {deedsFor(props).map(([name, keys, act]) => (
        <MenuItem key={name} title={name} {...(keys === undefined ? {} : { keys })} onClick={act} />
      ))}
      {commands.canBeMind() ? (
        <MenuItem title={words.makeMind} onClick={() => commands.setMind(true)} />
      ) : null}
    </>
  );
}
