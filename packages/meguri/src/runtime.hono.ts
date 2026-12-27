/** What the editor needs from hono/jsx, under React's names (`runtime.react.ts`). */
import { useEffect as useHonoEffect, useLayoutEffect, useRef, type Child } from 'hono/jsx';
import type { JSX } from 'hono/jsx/jsx-runtime';

export { Fragment, useId, useLayoutEffect, useMemo, useRef, useState } from 'hono/jsx';
export { createPortal } from 'hono/jsx/dom';
export type ReactNode = Child;
export type ReactElement = JSX.Element;

type Effect = Parameters<typeof useHonoEffect>[0];
type Started = { effect: Effect; clean: () => void };

/**
 * The `useEffect` of hono/jsx, but each effect starts once. hono/jsx starts one again for every drawing before the next
 * frame, starts one whose part is gone by then, and forgets to clean up after both: an editor would be there twice.
 */
export function useEffect(effect: Effect, deps?: readonly unknown[]): void {
  const startedRef = useRef<Started | undefined>(undefined);
  const isGoneRef = useRef(false);
  useLayoutEffect(
    () => () => {
      isGoneRef.current = true;
    },
    [],
  );
  useHonoEffect(() => {
    const before = startedRef.current;
    if (before?.effect === effect) return before.clean;
    if (isGoneRef.current) return undefined;
    before?.clean();
    const end = effect();
    let isClean = false;
    const clean = (): void => {
      if (isClean) return;
      isClean = true;
      end?.();
    };
    startedRef.current = { effect, clean };
    return clean;
  }, deps);
}
