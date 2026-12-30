/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';

import { useState } from '#jsx';
import { Button, Muted } from '#najimu-ui';

import type { DiagramWords } from './words';

/** Makes a form of the letters. The browser draws them for that, which some do not let a page read. */
export function LettersButton({ commands, words }: { commands: Commands; words: DiagramWords }) {
  const [said, setSaid] = useState('');
  if (!commands.canOutlineText()) return null;
  const press = async (): Promise<void> => {
    const isMade = await commands.outlineText().catch(() => false);
    setSaid(isMade ? '' : words.noLetterForm);
  };
  return (
    <>
      <Button
        size="s"
        onClick={() => {
          void press();
        }}
      >
        {words.lettersToForm}
      </Button>
      <div role="status">{said === '' ? null : <Muted>{said}</Muted>}</div>
    </>
  );
}
