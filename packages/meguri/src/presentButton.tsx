/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Screens, Stage } from '@meguri-dev/core';

import { PlayIcon } from '#icons';
import { useState } from '#jsx';
import { Tool } from '#najimu-ui';

import { presented, type Presented } from './presented';
import { PresentLater } from './presentLater';
import type { DiagramWords } from './words';

import bar from './diagram.module.css';

type PresentButtonProps = {
  stage: Stage;
  words: DiagramWords;
  screens: Screens | undefined;
  /** Without the word on it. */
  isBrief: boolean;
};
/** Shows the slides from the one that is open. There is none without slides: other pages are presented from the File menu. */
export function PresentButton({ stage, words, screens, isBrief }: PresentButtonProps) {
  const [began, setBegan] = useState<Presented | undefined>(undefined);
  if (!stage.commands.hasSlides()) return null;
  return (
    <>
      <Tool
        className={bar['try']}
        aria-label={words.present}
        title={words.present}
        onClick={() => {
          const { editor } = stage;
          // A diagram among the slides is no part of the talk by itself
          const first = editor.diagram().pages.find(({ slide }) => slide !== undefined);
          const isOnSlide = editor.page().slide !== undefined;
          setBegan(presented(stage, screens, isOnSlide ? undefined : first?.id));
        }}
      >
        <PlayIcon />
        {isBrief ? null : words.presentShort}
      </Tool>
      {began === undefined ? null : (
        <PresentLater began={began} words={words} onClose={() => setBegan(undefined)} />
      )}
    </>
  );
}
