/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Page } from '@meguri-dev/core';

import { useState } from '#jsx';
import { Button, Choice, Muted } from '#najimu-ui';

import { ActionRows } from './actionRows';
import { Fold } from './fold';
import type { PanelProps } from './formatParts';
import type { Presented } from './presented';
import { PresentWindow } from './presentWindow';

import s from './panel.module.css';

type OpeningPartProps = PanelProps & { commands: Commands; toPresent: () => Presented };
/** What the page does by itself while it is presented. */
export function OpeningPart({ toPresent, ...props }: OpeningPartProps) {
  const { editor, words } = props;
  const [began, setBegan] = useState<Presented | undefined>(undefined);
  const { id, opening } = editor.page();
  const set = (next: Page['opening'], group?: string): void => {
    editor.edit(
      (page) => ({ ...page, opening: next }),
      group === undefined ? {} : { group: `opening ${group}` },
    );
  };
  return (
    <section className={s['part']} aria-label={words.opening}>
      <Fold key={id} editor={editor} title={words.opening} isSet={opening !== undefined}>
        <Muted>{words.openingHint}</Muted>
        <ActionRows
          {...props}
          label={words.opening}
          link={opening?.link ?? ''}
          set={(link, group) => set(link === undefined ? undefined : { ...opening, link }, group)}
        />
        {opening === undefined ? null : (
          <>
            <Choice
              type="checkbox"
              checked={opening.once !== true}
              onChange={(on: boolean) => set({ ...opening, once: on ? undefined : true })}
            >
              {words.openingAgain}
            </Choice>
            <Choice
              type="checkbox"
              checked={opening.off === true}
              onChange={(off: boolean) => set({ ...opening, off: off ? true : undefined })}
            >
              {words.openingOff}
            </Choice>
            <Button size="s" disabled={opening.off === true} onClick={() => setBegan(toPresent())}>
              {words.tryOpening}
            </Button>
          </>
        )}
      </Fold>
      {began === undefined ? null : (
        <PresentWindow began={began} words={words} onClose={() => setBegan(undefined)} />
      )}
    </section>
  );
}
