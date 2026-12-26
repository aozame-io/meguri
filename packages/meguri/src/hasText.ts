import type { Stage } from '@meguri-dev/core';

/** Whether something on the page was made of a text. */
export const hasText = (stage: Stage | undefined): boolean =>
  stage?.editor.page().things.some((thing) => thing.told?.text !== undefined) === true;
