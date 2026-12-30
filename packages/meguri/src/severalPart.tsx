/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';

import { useLayoutEffect, useRef, useState } from '#jsx';
import { Button, Choice, Muted, TextArea, TextField } from '#najimu-ui';

import { valueOf, type FieldEvent } from './events';
import { Fold } from './fold';
import type { PanelProps } from './formatParts';

import s from './panel.module.css';

/** Whether all that is chosen has a label with a number. */
export function NumberedChoice({
  commands,
  words,
}: Pick<PanelProps, 'words'> & { commands: Commands }) {
  return (
    <Choice
      type="checkbox"
      checked={commands.hasNumbers()}
      onChange={(on: boolean) => commands.putNumbers(on)}
    >
      {words.numbered}
    </Choice>
  );
}

/** One text for all that is chosen, and names that are counted. */
export function SeveralPart({ editor, commands, words }: PanelProps & { commands: Commands }) {
  const [names, setNames] = useState('');
  const text = commands.textOfAll();
  const ref = useRef<HTMLLabelElement>(null);
  useLayoutEffect(() => {
    // After a step back, too
    const field = ref.current?.querySelector('textarea') ?? null;
    if (field !== null && field.value !== (text ?? '')) field.value = text ?? '';
  }, [text]);
  return (
    <section className={s['part']} aria-label={words.several}>
      <Fold isNear editor={editor} title={words.several} isSet={false}>
        <NumberedChoice commands={commands} words={words} />
        <label ref={ref} className={s['row']}>
          <span className={s['name']}>{words.textOfAll}</span>
          <TextArea
            className={s['words']}
            rows={2}
            defaultValue={text ?? ''}
            placeholder={text === undefined ? words.textsDiffer : undefined}
            onInput={(event: FieldEvent) => commands.writeAll(valueOf(event))}
          />
        </label>
        <label className={s['row']}>
          <span className={s['name']}>{words.nameOfAll}</span>
          <TextField
            className={s['words']}
            defaultValue=""
            onInput={(event: FieldEvent) => setNames(valueOf(event))}
          />
        </label>
        <Muted>{words.nameHint}</Muted>
        <Button disabled={names.trim() === ''} onClick={() => commands.nameAll(names)}>
          {words.nameAll}
        </Button>
      </Fold>
    </section>
  );
}
