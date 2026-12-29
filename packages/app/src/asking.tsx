/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { Button, Dialog, DialogActions } from '@najimu/ui/preact';

import type { Session } from './sessionState';
import type { Words } from './words';

type AskingProps = { kind: 'discard' | 'overwrite' | 'leftover'; words: Words; session: Session };

/** The window that asks before something is lost. */
export function Asking({ kind, words, session }: AskingProps) {
  const { title, text, yes } = words[kind];
  const instead = { discard: words.save, overwrite: undefined, leftover: words.goOn }[kind];
  return (
    <Dialog open title={title} description={text} onClose={() => session.answer(false)}>
      <DialogActions>
        <Button onClick={() => session.answer(false)}>{words.cancel}</Button>
        <Button
          {...(instead === undefined && { tone: 'danger', emphasis: 'strong' })}
          onClick={() => session.answer(true)}
        >
          {yes}
        </Button>
        {instead === undefined ? null : (
          <Button emphasis="strong" onClick={() => session.instead()}>
            {instead}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
