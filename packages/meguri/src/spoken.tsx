/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';

import { VisuallyHidden } from '#najimu-ui';

import { describe } from './describe';
import type { DiagramWords } from './words';

type SpokenProps = { id: string; stage: Stage | undefined; words: DiagramWords };
/** What a screen reader says of the drawing: how it is used, and what is chosen. */
export function Spoken({ id, stage, words }: SpokenProps) {
  return (
    <>
      <div id={id}>
        <VisuallyHidden>{words.canvasHelp}</VisuallyHidden>
      </div>
      <VisuallyHidden status>
        {stage === undefined || stage.editor.selection().length === 0 ? '' : describe(stage, words)}
      </VisuallyHidden>
    </>
  );
}
