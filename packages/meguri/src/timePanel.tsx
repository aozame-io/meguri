/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';

import { later } from './later';
import type { TimeProps } from './timeline';
import type { DiagramWords } from './words';

const Timeline = later<TimeProps>(async () => {
  const loaded = await import('./timeline');
  return { View: loaded.Timeline };
});

/** The motions of the page along the time that they take, below the drawing, once they are asked for. */
export function TimePanel({ stage, words }: { stage: Stage | undefined; words: DiagramWords }) {
  const { fixed = true, time } = stage?.editor.state() ?? {};
  return stage === undefined || fixed || time === undefined ? null : (
    <Timeline stage={stage} words={words} />
  );
}
