/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Formulas, Page, Screens, Stage } from '@meguri-dev/core';
import { hasJoins } from '@meguri-dev/core/internal';

import { ShareIcon } from '#icons';
import { useId, useState } from '#jsx';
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

/** A button that opens the window. There is none on a page where no line joins two shapes. */
export function ExploreButton({ stage, words, screens }: ExploreProps) {
  const id = useId();
  const [began, setBegan] = useState<Began | undefined>(undefined);
  const { editor, commands } = stage;
  if (!hasJoins(editor.page())) return null;
  return (
    <>
      <ToolButton
        icon={<ShareIcon />}
        label={words.explore}
        onClick={() =>
          setBegan({
            page: editor.page(),
            start: editor.selection()[0],
            screens,
            formulas: editor.formulas(),
          })
        }
      />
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
