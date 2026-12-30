/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { later } from './later';
import type { PresentWindowProps } from './presentWindow';

const PresentWindow = later<PresentWindowProps>(async () => {
  const loaded = await import('./presentWindow');
  return { View: loaded.PresentWindow };
});

/** The pages one at a time over all of the window, loaded when that is asked for. */
export function PresentLater(props: PresentWindowProps) {
  return <PresentWindow {...props} />;
}
