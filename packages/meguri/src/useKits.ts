import type { Kit, KitSource, Stage } from '@meguri-dev/core';
import { kitOnce } from '@meguri-dev/core/internal';

import { useEffect } from '#jsx';

/** The kits of the app, which come into the drawing with the first thing of them that is put there. */
export function useKits(
  stage: Stage | undefined,
  sources: readonly KitSource[] = [],
): readonly Kit[] {
  const kits = sources.map(kitOnce);
  useEffect(() => {
    stage?.commands.offerKits(kits);
  });
  return kits;
}
