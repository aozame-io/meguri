/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { pointTo, type Stage } from '@meguri-dev/core';
import { WAITING } from '@meguri-dev/core/internal';

import { useEffect, useRef, useState, type ReactNode } from '#jsx';
import { NoticeArea, Toast } from '#najimu-ui';

import type { Failure } from './downloads';
import type { DiagramWords } from './words';

/** Where Ctrl+Shift+C is not for the drawing: fields of the panels, and windows. */
const ELSEWHERE = 'input:not([type="checkbox"], [type="radio"]), textarea, select, dialog';

export type PointingOptions = {
  words: DiagramWords;
  file: string | undefined;
  onFailed: (what: Failure | undefined) => void;
};
export type Pointing = {
  /** Copies which part of the drawing is chosen, for the chat of an AI. */
  point: () => void;
  /** Says that it was copied. */
  told: ReactNode;
};
/** Tells an AI which part is meant: from the menu, and with Ctrl+Shift+C. */
export function usePointing(
  stage: Stage | undefined,
  hostRef: { current: HTMLElement | null },
  { words, file, onFailed }: PointingOptions,
): Pointing {
  const [times, setTimes] = useState(0);
  const copy = async (passage?: string): Promise<void> => {
    if (stage === undefined) return;
    const { editor } = stage;
    try {
      await navigator.clipboard.writeText(
        pointTo(editor.page(), editor.selection(), { file, passage }),
      );
      setTimes((before) => before + 1);
    } catch {
      // Not on a page with https, or somebody said no
      onFailed('noClipboard');
    }
  };
  const copyRef = useRef(copy);
  useEffect(() => {
    copyRef.current = copy;
  });
  useEffect(() => {
    const whole = hostRef.current?.closest('section');
    const press = (event: KeyboardEvent): void => {
      const { target, ctrlKey, metaKey, shiftKey, altKey } = event;
      if (event.code !== 'KeyC' || !(ctrlKey || metaKey) || !shiftKey || altKey) return;
      if (!(target instanceof Element)) return;
      // While a text is typed in the drawing, the words that are marked in it are meant
      const field = target.closest(`[contenteditable]:not(.${WAITING})`);
      if (field === null && target.closest(ELSEWHERE) !== null) return;
      event.preventDefault();
      void copyRef.current(field === null ? undefined : (getSelection()?.toString() ?? ''));
    };
    // On its way down: the field for a text keeps its keys from all around it
    whole?.addEventListener('keydown', press, true);
    return () => {
      whole?.removeEventListener('keydown', press, true);
    };
  }, [hostRef]);
  return {
    point: () => {
      void copy();
    },
    told: (
      <NoticeArea>
        {times === 0 ? null : (
          <Toast key={times} tone="success" onClose={() => setTimes(0)}>
            {words.pointedOut}
          </Toast>
        )}
      </NoticeArea>
    ),
  };
}
