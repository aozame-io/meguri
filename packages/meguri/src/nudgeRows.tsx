/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Editor } from '@meguri-dev/core';
import { MOST_NUDGE, nudgeOf, type Nudges } from '@meguri-dev/core/internal';

import { NumberRow } from './fields';
import { keepNudges } from './keptNudges';
import type { DiagramWords } from './words';

/** How far the arrow keys move something: for the one who draws, and not for the drawing. */
export function NudgeRows({ editor, words }: { editor: Editor; words: DiagramWords }) {
  const set = (change: Nudges): void => {
    const nudges = { ...editor.state().nudges, ...change };
    keepNudges(nudges);
    editor.set({ nudges });
  };
  const rows = [
    { name: 'usual', label: words.nudgeBy, value: nudgeOf(editor, false) },
    { name: 'shifted', label: words.nudgeWithShift, value: nudgeOf(editor, true) },
  ] as const;
  return rows.map(({ name, label, value }) => (
    <NumberRow
      key={name}
      label={label}
      value={value}
      min={0.1}
      max={MOST_NUDGE}
      onChange={(far) => set({ [name]: far })}
    />
  ));
}
