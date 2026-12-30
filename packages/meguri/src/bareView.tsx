/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';

import { PanelLeftIcon } from '#icons';
import { ToolButton } from '#najimu-ui';

import type { DiagramWords } from './words';

import s from './diagram.module.css';

type BareButtonProps = {
  stage: Stage | undefined;
  hostRef: { current: HTMLElement | null };
  words: DiagramWords;
};
/** The way back for a pointer. */
export function BareButton({ stage, hostRef, words }: BareButtonProps) {
  if (stage?.editor.state().bare !== true) return null;
  return (
    <div className={s['bare-button']}>
      <ToolButton
        icon={<PanelLeftIcon />}
        label={words.showPanels}
        onClick={() => {
          stage.editor.set({ bare: false });
          hostRef.current?.focus({ preventScroll: true });
        }}
      />
    </div>
  );
}
