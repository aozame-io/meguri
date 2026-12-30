/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor, Shape } from '@meguri-dev/core';
import { TELLS } from '@meguri-dev/core/internal';

import { useEffect, useRef } from '#jsx';
import { Choice, Choices, Heading, Muted, TextArea, Tool } from '#najimu-ui';

import { calledOf } from './describe';
import { valueOf, type FieldEvent } from './events';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type HandProps = { editor: Editor; commands: Commands; words: DiagramWords };

/** Whether the chosen shape is ready, and the note for whoever builds it. Who only looks reads them here. */
export function HandPart({ editor, commands, words, shape }: HandProps & { shape: Shape }) {
  const { ready = false, note } = shape;
  const { text = '', tells = [] } = note ?? {};
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const field = ref.current?.querySelector('textarea') ?? null;
    if (field !== null && field.value !== text) field.value = text;
  }, [text]);
  const { fixed } = editor.state();
  if (fixed && !ready && text === '') return null;
  return (
    <section ref={ref} className={s['part']} aria-label={words.toBuild}>
      <Heading level={3} className={s['title']}>
        {words.toBuild}
      </Heading>
      {fixed ? (
        <>
          {ready ? <p className={s['said']}>{words.isReady}</p> : null}
          {text === '' ? null : <p className={s['said']}>{text}</p>}
        </>
      ) : (
        <>
          <Choice
            type="checkbox"
            checked={ready}
            onChange={(on: boolean) => commands.markReady(on)}
          >
            {words.isReady}
          </Choice>
          <TextArea
            aria-label={words.note}
            placeholder={words.note}
            rows={3}
            defaultValue={text}
            onInput={(event: FieldEvent) => commands.writeNote({ text: valueOf(event) })}
          />
          <span aria-hidden="true">{words.noteShows}</span>
          <Choices role="group" label={words.noteShows}>
            <div className={s['ticks']}>
              {TELLS.map((tell) => (
                <Choice
                  key={tell}
                  type="checkbox"
                  checked={tells.includes(tell)}
                  onChange={(on: boolean) =>
                    commands.writeNote({
                      tells: on ? [...tells, tell] : tells.filter((one) => one !== tell),
                    })
                  }
                >
                  {words.tells[tell]}
                </Choice>
              ))}
            </div>
          </Choices>
          <Muted>{words.noteHint}</Muted>
        </>
      )}
    </section>
  );
}

/** The shapes of the page that are ready. A press goes to one. */
export function ReadyList({ editor, commands, words }: HandProps) {
  const ready = commands.readyShapes();
  if (ready.length === 0) return null;
  return (
    <section className={s['part']} aria-label={words.readyShapes}>
      <Heading level={3} className={s['title']}>
        {words.readyShapes}
      </Heading>
      <ul className={s['problems']}>
        {ready.map((shape) => (
          <li key={shape.id}>
            <Tool
              className={s['problem']}
              onClick={() => {
                editor.select([shape.id]);
                commands.show();
              }}
            >
              {calledOf(shape, words)}
            </Tool>
          </li>
        ))}
      </ul>
    </section>
  );
}
