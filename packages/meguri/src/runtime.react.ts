/** What the editor needs from React. The other files have the same for Preact and hono/jsx. */
import type { ReactElement, ReactNode } from 'react';
import { createPortal as portal } from 'react-dom';

export {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
/** With a type of its own, so that the types of the editor do not ask an app for those of `react-dom`. */
export const createPortal: (children: ReactNode, place: Element) => ReactElement = portal;
