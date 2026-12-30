/** Which kinds are open in the list of shapes, for an app that keeps that for the next start. */
import { useEffect, useRef } from '#jsx';

import type { Offers } from './swatches';

/** `around` has the kinds in it, in the order of `names`. The answer tells which are open at first. */
export function useOpenKinds(
  around: { readonly current: HTMLElement | null },
  names: readonly string[],
  offers: Offers | undefined,
): (name: string) => boolean {
  // From then on the browser opens and closes them
  const firstRef = useRef(offers?.defaultOpenShapes ?? ['general']);
  const latestRef = useRef({ names, tell: offers?.onOpenShapesChange });
  useEffect(() => {
    latestRef.current = { names, tell: offers?.onOpenShapesChange };
  });
  useEffect(() => {
    const panel = around.current;
    let before = firstRef.current.join('\n');
    const toggled = (): void => {
      const { names: all, tell } = latestRef.current;
      // A set has groups of its own, which are folds in a fold. So are the kinds that few need, but each is one by itself
      const folds = [...(panel?.querySelectorAll('details') ?? [])].filter((fold) => {
        const within = fold.parentElement?.closest('details, [data-kinds]') ?? null;
        const holdsKinds = fold.querySelector('[data-kinds]') !== null;
        return !holdsKinds && (within === null || within.matches('[data-kinds]'));
      });
      const open = all.filter((_, at) => folds[at]?.open === true);
      if (open.join('\n') === before) return;
      before = open.join('\n');
      tell?.(open);
    };
    // The event does not bubble
    panel?.addEventListener('toggle', toggled, true);
    return () => panel?.removeEventListener('toggle', toggled, true);
  }, [around]);
  return (name) => firstRef.current.includes(name);
}
