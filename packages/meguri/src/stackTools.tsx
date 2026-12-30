/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { swapped, turnedOff, type Hideable } from '@meguri-dev/core/internal';

import { ArrowUpIcon, EyeIcon, EyeOffIcon, TrashIcon } from '#icons';
import { ToolButton } from '#najimu-ui';

type StackToolsProps<Of extends Hideable> = {
  /** The one that they are for, and where it is. */
  one: Of;
  at: number;
  /** Where the uppermost is. */
  top: number;
  labels: { hide: string; up: string; remove: string };
  onChange: (change: (now: readonly Of[]) => readonly Of[]) => void;
};
/** Hides a paint or an effect, puts it over the next one, or takes it away. */
export function StackTools<Of extends Hideable>({
  one,
  at,
  top,
  labels,
  onChange,
}: StackToolsProps<Of>) {
  const isHidden = one.off === true;
  return (
    <>
      {at === top ? null : (
        <ToolButton
          icon={<ArrowUpIcon />}
          label={labels.up}
          onClick={() => onChange((now) => swapped(now, at, top > at ? 1 : -1))}
        />
      )}
      <ToolButton
        icon={isHidden ? <EyeOffIcon /> : <EyeIcon />}
        label={labels.hide}
        pressed={isHidden}
        onClick={() => onChange((now) => now.map((of, i) => (i === at ? turnedOff(of) : of)))}
      />
      <ToolButton
        icon={<TrashIcon />}
        label={labels.remove}
        onClick={() => onChange((now) => now.toSpliced(at, 1))}
      />
    </>
  );
}
