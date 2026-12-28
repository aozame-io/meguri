/** What was done, one step after the other, to go back and on again. */
import { useRef, useState } from 'preact/hooks';

type Kept<T> = { readonly past: readonly T[]; readonly next: readonly T[] };
/** So many steps back. */
const MOST = 100;
export function useSteps<T>(now: T, onChange: (next: T) => void) {
  const [kept, setKept] = useState<Kept<T>>({ past: [], next: [] });
  const { past, next } = kept;
  /** What the last step was about: typing in one field is one step. */
  const aboutRef = useRef<string | undefined>(undefined);
  const step = (after: T, about?: string): void => {
    const isSame = about !== undefined && about === aboutRef.current && past.length > 0;
    aboutRef.current = about;
    setKept({ past: isSame ? past : [...past, now].slice(-MOST), next: [] });
    onChange(after);
  };
  const [before, after] = [past.at(-1), next[0]];
  return {
    step,
    undo:
      before === undefined
        ? undefined
        : () => {
            aboutRef.current = undefined;
            setKept({ past: past.slice(0, -1), next: [now, ...next] });
            onChange(before);
          },
    redo:
      after === undefined
        ? undefined
        : () => {
            aboutRef.current = undefined;
            setKept({ past: [...past, now], next: next.slice(1) });
            onChange(after);
          },
  };
}
