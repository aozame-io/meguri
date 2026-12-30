/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';

import { Choice, Heading, Muted } from '#najimu-ui';

import { ChooseRow, TextRow } from './fields';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type AskProps = { commands: Commands; words: DiagramWords };

/** Under which names the chosen thing in a component can be another one in each copy. */
export function AskPart({ commands, words }: AskProps) {
  const found = commands.asks();
  if (found === undefined) return null;
  const { asks, kinds, canBeSlot } = found;
  return (
    <section className={s['part']} aria-label={words.asks}>
      <Heading level={3} className={s['title']}>
        {words.asks}
      </Heading>
      {kinds.map((kind) => (
        <TextRow
          key={kind}
          label={words.askFor[kind]}
          value={asks[kind] ?? ''}
          mayBeEmpty
          onChange={(name) => commands.askFor({ [kind]: name === '' ? undefined : name })}
        />
      ))}
      {canBeSlot ? (
        <Choice
          type="checkbox"
          checked={asks.slot === true}
          onChange={(slot: boolean) => commands.askFor({ slot: slot || undefined })}
        >
          {words.isSlot}
        </Choice>
      ) : null}
      <Muted>{words.askHint}</Muted>
    </section>
  );
}

/** What the chosen copy says, shows and holds where its component asks for it. */
export function AnswerRows({ commands, words }: AskProps) {
  return (
    <>
      {commands.questions().map((question) => {
        const { kind, name, ids } = question;
        const key = `${kind} ${name}`;
        if (kind === 'words')
          return (
            <TextRow
              key={key}
              label={name}
              value={question.now}
              mayBeEmpty
              onChange={(typed) => commands.sayInCopy(ids, typed)}
            />
          );
        if (kind === 'shown')
          return (
            <Choice
              key={key}
              type="checkbox"
              checked={question.now}
              onChange={(on: boolean) => commands.showInCopy(ids, on)}
            >
              {name}
            </Choice>
          );
        return (
          <ChooseRow
            key={key}
            label={name}
            value={question.now}
            options={question.all.map(
              (one) => [one.id, one.name ?? words.unnamedComponent] as const,
            )}
            onChange={(id) => commands.swapInCopy(ids, id)}
          />
        );
      })}
    </>
  );
}
