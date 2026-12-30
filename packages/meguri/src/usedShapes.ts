import type { Page } from '@meguri-dev/core';

import { OFFERED } from './offered';

/** The shapes of the list that are on the page, in the order of the list. */
export function usedOn({ things }: Page): readonly string[] {
  const used = new Set(things.flatMap((thing) => (thing.kind === 'shape' ? [thing.shape] : [])));
  return OFFERED.flatMap(([, shapes]) => shapes.filter((shape) => used.has(shape)));
}
