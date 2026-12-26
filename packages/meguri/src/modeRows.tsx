/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Shape, WordStyle } from '@meguri-dev/core';
import { canHold } from '@meguri-dev/core/internal';

import { TrashIcon } from '#icons';
import { useLayoutEffect, useRef } from '#jsx';
import { Choice, Muted, TextArea, ToolButton } from '#najimu-ui';

import { valueOf, type FieldEvent } from './events';
import { ChooseRow } from './fields';
import { NameField } from './nameField';
import { StyleHead, type StyleProps } from './styleHead';

import s from './panel.module.css';

/** The mode that the drawing is in. What is changed in the styles is changed for that one. */
export function ModeRows({ commands, words }: StyleProps) {
  const { modes = [], mode } = commands.styles();
  if (modes.length === 0) return null;
  const now = modes.find(({ id }) => id === mode);
  return (
    <div className={s['text-style']}>
      <ChooseRow
        label={words.mode}
        value={now?.id ?? ''}
        options={[['', words.noMode], ...modes.map(({ id, name }) => [id, name] as const)]}
        onChange={(id) => commands.showMode(id === '' ? undefined : id)}
      />
      {now === undefined ? null : (
        <div className={s['layer']}>
          <NameField
            key={now.id}
            label={words.modeNamed(now.name)}
            name={now.name}
            onChange={(typed) => commands.renameMode(now.id, typed)}
          />
          <ToolButton
            icon={<TrashIcon />}
            label={words.removeMode(now.name)}
            onClick={() => commands.removeMode(now.id)}
          />
        </div>
      )}
      <Muted>{words.modeHint(now?.name ?? words.noMode)}</Muted>
    </div>
  );
}

/** What is written wherever the style is used. */
function WordsRow({ commands, words, style }: StyleProps & { style: WordStyle }) {
  const ref = useRef<HTMLLabelElement>(null);
  useLayoutEffect(() => {
    // After a step back, and in another mode, too
    const field = ref.current?.querySelector('textarea') ?? null;
    if (field !== null && field.value !== style.words) field.value = style.words;
  }, [style.words]);
  return (
    <div role="group" aria-label={style.name} className={s['text-style']}>
      <StyleHead {...{ commands, words, style }} />
      <label ref={ref} className={s['row']}>
        <span className={s['name']}>{words.styleOf.words}</span>
        <TextArea
          className={s['words']}
          rows={1}
          defaultValue={style.words}
          onInput={(event: FieldEvent) =>
            commands.changeWordStyle(style.id, { words: valueOf(event) })
          }
        />
      </label>
    </div>
  );
}
/** What the drawing says in many places, and what of it is seen. */
export function ValueRows({ commands, words }: StyleProps) {
  const { words: said = [], switches = [] } = commands.styles();
  return (
    <>
      {said.map((style) => (
        <WordsRow key={style.id} {...{ commands, words, style }} />
      ))}
      {switches.map((style) => (
        <div key={style.id} role="group" aria-label={style.name} className={s['text-style']}>
          <StyleHead {...{ commands, words, style }} />
          <Choice
            type="checkbox"
            checked={style.on}
            onChange={(on: boolean) => commands.changeSwitchStyle(style.id, { on })}
          >
            {words.isShown}
          </Choice>
        </div>
      ))}
    </>
  );
}

/** The mode of a frame, and of all that lies in it. */
export function FrameModeRow({ commands, words, shape }: StyleProps & { shape: Shape }) {
  const { modes = [] } = commands.styles();
  if (modes.length === 0 || (!canHold(shape) && shape.shape !== 'group')) return null;
  return (
    <ChooseRow
      label={words.frameMode}
      value={modes.find(({ id }) => id === shape.mode)?.id ?? ''}
      options={[['', words.modeAround], ...modes.map(({ id, name }) => [id, name] as const)]}
      onChange={(id) => commands.giveMode(id === '' ? undefined : id)}
    />
  );
}
