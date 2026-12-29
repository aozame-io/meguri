/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { Button, Dialog, DialogActions } from '@najimu/ui/preact';

import type { Session } from './session';
import type { Words } from './words';

type AskingProps = { kind: 'discard' | 'overwrite'; words: Words; session: Session };

/** The window that asks before something is lost. */
export function Asking({ kind, words, session }: AskingProps) {
  const { title, text, yes } = words[kind];
  const isLosing = kind === 'discard';
  return (
    <Dialog open title={title} description={text} onClose={() => session.answer(false)}>
      <DialogActions>
        <Button onClick={() => session.answer(false)}>{words.cancel}</Button>
        <Button {...(!isLosing && { tone: 'danger' })} onClick={() => session.answer(true)}>
          {yes}
        </Button>
        {isLosing ? (
          <Button tone="primary" onClick={() => void session.saveFirst()}>
            {words.save}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}
