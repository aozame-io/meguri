/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor, ThingId } from '@meguri-dev/core';
import { looseOn, nameOfScreen } from '@meguri-dev/core/later';

import { Heading, RowButton } from '#najimu-ui';

import type { DiagramWords } from './words';

import s from './panel.module.css';

/** More would only be a long list. */
const SHOWN = 20;
type LooseProps = { editor: Editor; commands: Commands; words: DiagramWords };
/** The screens that a line was forgotten at, as it seems. Not there while there are none. */
export function LoosePart({ editor, commands, words }: LooseProps) {
  const scene = editor.scene();
  const { unreached, last } = looseOn(scene);
  // A way through an app ends somewhere: that alone is nothing to look at
  const ends = last.length < 2 ? [] : last;
  if (unreached.length + ends.length === 0) return null;
  const row = (say: (name: string) => string) => (id: ThingId) => (
    <li key={id}>
      <RowButton
        size="s"
        title={say(nameOfScreen(scene, id))}
        onClick={() => {
          editor.select([id]);
          commands.show();
        }}
      />
    </li>
  );
  return (
    <section className={s['part']} aria-label={words.looseScreens}>
      <Heading level={3} className={s['title']}>
        {words.looseScreens}
      </Heading>
      <ul className={s['problems']}>
        {unreached.slice(0, SHOWN).map(row(words.unreached))}
        {ends.slice(0, SHOWN).map(row(words.lastScreen))}
      </ul>
    </section>
  );
}
