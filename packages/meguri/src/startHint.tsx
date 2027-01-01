/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';

import { useState } from '#jsx';
import { Button } from '#najimu-ui';

import { TalkWindow } from './talkWindow';
import type { TemplateWindow } from './templateWindow';
import type { DiagramWords } from './words';

import s from './diagram.module.css';

type StartHintProps = {
  stage: Stage | undefined;
  words: DiagramWords;
  /** Nothing where the app has no such window. */
  templates: TemplateWindow | undefined;
  /** Makes a text of a drawing that is still empty. */
  onWrite: () => void;
  /** Makes a table of the page that is still empty. */
  onTable: () => void;
};
/** On a page with nothing on it: how to begin. It goes with the first shape. */
export function StartHint({ stage, words, templates, onWrite, onTable }: StartHintProps) {
  const [talks, setTalks] = useState(false);
  if (stage === undefined || templates === undefined) return null;
  const { things, slide, backdrop } = stage.editor.page();
  const isEmpty = slide === undefined && things.every(({ kind }) => kind === 'layer');
  if (!isEmpty || backdrop !== undefined || stage.editor.state().tool !== 'select') return null;
  const { pages, format } = stage.editor.diagram();
  return (
    <>
      <div className={s['start-hint']}>
        <p>{words.startHint}</p>
        <Button emphasis="strong" opens={templates.id} onClick={templates.ask}>
          {words.fromTemplate}
        </Button>
        <div className={s['start-others']}>
          {/* Those files have no words for it */}
          {format === 'md' || format === 'flow' ? null : (
            <>
              <Button onClick={() => stage.commands.beginMind(words.mindTopic)}>
                {words.newMind}
              </Button>
              <Button onClick={onTable}>{words.newTable}</Button>
            </>
          )}
          {/* One that belongs to a file stays what it is */}
          {pages.length > 1 || format !== undefined ? null : (
            <>
              <Button onClick={onWrite}>{words.documentNew}</Button>
              <Button onClick={() => setTalks(true)}>{words.makeSlides}</Button>
            </>
          )}
        </div>
      </div>
      {talks ? <TalkWindow stage={stage} words={words} onClose={() => setTalks(false)} /> : null}
    </>
  );
}
