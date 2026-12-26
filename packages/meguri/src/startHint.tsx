/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';

import { Button } from '#najimu-ui';

import type { TemplateWindow } from './templateWindow';
import type { DiagramWords } from './words';

import s from './diagram.module.css';

type StartHintProps = {
  stage: Stage | undefined;
  words: DiagramWords;
  /** Nothing where the app has no such window. */
  templates: TemplateWindow | undefined;
};
/** On a page with nothing on it: how to begin. It goes with the first shape. */
export function StartHint({ stage, words, templates }: StartHintProps) {
  if (stage === undefined || templates === undefined) return null;
  const { things, slide, backdrop } = stage.editor.page();
  const isEmpty = slide === undefined && things.every(({ kind }) => kind === 'layer');
  if (!isEmpty || backdrop !== undefined || stage.editor.state().tool !== 'select') return null;
  return (
    <div className={s['start-hint']}>
      <p>{words.startHint}</p>
      <Button opens={templates.id} onClick={templates.ask}>
        {words.fromTemplate}
      </Button>
    </div>
  );
}
