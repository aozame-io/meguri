import { createContext } from 'preact';

/** The places in the bar on top. There are none before it is drawn. */
export const BarContext = createContext<{
  readonly start: HTMLElement | null;
  readonly end: HTMLElement | null;
}>({ start: null, end: null });
