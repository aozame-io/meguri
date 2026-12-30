/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { Question } from './question';
import type { Session } from './sessionState';
import type { Words } from './words';

type AskingProps = { kind: 'discard' | 'overwrite' | 'leftover'; words: Words; session: Session };

/** What is asked about the drawing. */
export function Asking({ kind, words, session }: AskingProps) {
  return (
    <Question
      of={words[kind]}
      cancel={words.cancel}
      onCancel={() => session.answer(false)}
      onYes={() => session.answer(true)}
      instead={{ discard: words.save, overwrite: undefined, leftover: words.goOn }[kind]}
      onInstead={() => session.instead()}
    />
  );
}
