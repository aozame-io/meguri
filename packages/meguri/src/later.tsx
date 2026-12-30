/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { ReactNode } from '#jsx';

import { useLater } from './useLater';

/**
 * A component whose code is loaded when it is first on the page, for windows and panels that the start does without. Nothing
 * is there until then.
 */
export function later<P extends object>(
  load: () => Promise<{ View: (props: P) => ReactNode }>,
): (props: P) => ReactNode {
  return function Later(props) {
    const loaded = useLater(load);
    return loaded === undefined ? null : <loaded.View {...props} />;
  };
}
