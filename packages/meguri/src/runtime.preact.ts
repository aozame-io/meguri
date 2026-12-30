/** What the editor needs from Preact, under React's names and without preact/compat (`runtime.react.ts`). The default of `#jsx`. */
import type { ComponentChildren, JSX } from 'preact';

export { createPortal } from 'preact';
export {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'preact/hooks';
// The JSX runtime too (`#jsx/jsx-runtime`), so that where Preact comes from is said only here
export { Fragment, jsx, jsxDEV, jsxs, type JSX } from 'preact/jsx-runtime';
export type ReactNode = ComponentChildren;
export type ReactElement = JSX.Element;
