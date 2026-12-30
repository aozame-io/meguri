/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Formulas, Page, Screens, Stage } from '@meguri-dev/core';
import { hasJoins } from '@meguri-dev/core/internal';

import { ShareIcon } from '#icons';
import { useEffect, useId, useRef, useState } from '#jsx';
import { Dialog, ToolButton } from '#najimu-ui';

import type { ExploredProps } from './explored';
import { later } from './later';
import type { DiagramWords } from './words';

export type ExploreProps = { stage: Stage; words: DiagramWords; screens: Screens | undefined };

/** What it began with: an edit of the app in between does not start it again. */
export type Began = {
  page: Page;
  start: string | undefined;
  screens: Screens | undefined;
  formulas: Formulas | undefined;
};

const Explored = later<ExploredProps>(async () => {
  const loaded = await import('./explored');
  return { View: loaded.Explored };
});

/** A button that opens the window. With `asked` it is in a menu elsewhere, which counts how often it was pressed.
 * There is none on a page where no line joins two shapes. */
export function ExploreButton({
  stage,
  words,
  screens,
  asked,
}: ExploreProps & { asked?: number | undefined }) {
  const id = useId();
  const [began, setBegan] = useState<Began | undefined>(undefined);
  const { editor, commands } = stage;
  const begin = (): void =>
    setBegan({
      page: editor.page(),
      start: editor.selection()[0],
      screens,
      formulas: editor.formulas(),
    });
  const beginRef = useRef(begin);
  useEffect(() => {
    beginRef.current = begin;
  });
  useEffect(() => {
    if (asked !== undefined && asked > 0) beginRef.current();
  }, [asked]);
  if (!hasJoins(editor.page())) return null;
  return (
    <>
      {asked === undefined ? (
        <ToolButton icon={<ShareIcon />} label={words.explore} onClick={begin} />
      ) : null}
      <Dialog
        id={id}
        open={began !== undefined}
        title={words.explore}
        wide
        onClose={() => setBegan(undefined)}
      >
        {began === undefined ? null : (
          <Explored
            id={id}
            began={began}
            words={words}
            onShow={(shown) => {
              setBegan(undefined);
              editor.select([shown]);
              commands.show();
            }}
          />
        )}
      </Dialog>
    </>
  );
}
