/** What each one sets for this browser: who they are, the colors, and how wide the menu at the side is. */
import { createContext } from 'preact';
import { useState } from 'preact/hooks';

import { say } from './words';

export const THEMES = [
  { id: 'system', title: say('Auto', '自動') },
  { id: 'light', title: say('Light', '明るい') },
  { id: 'dark', title: say('Dark', '暗い') },
] as const;
type Theme = (typeof THEMES)[number]['id'];
/** By the one on white paper. The other is for dark paper: both are far enough from it to be read. */
export const ACCENTS = [
  { value: '#5b5bd6', dark: '#a5a5ff', title: say('Violet', '青紫') },
  { value: '#1d4ed8', dark: '#8ab4ff', title: say('Blue', '青') },
  { value: '#0f766e', dark: '#5fd3c4', title: say('Teal', '青緑') },
  { value: '#15803d', dark: '#74d68f', title: say('Green', '緑') },
  { value: '#b45309', dark: '#f5b066', title: say('Orange', 'オレンジ') },
  { value: '#be185d', dark: '#f7a1c4', title: say('Pink', 'ピンク') },
] as const;
type Settings = {
  readonly theme: Theme;
  /** One of `ACCENTS`. */
  readonly accent: string;
  /** The id of a member. */
  readonly user?: string;
  /** How wide the pages at the side are, in px. */
  readonly side: number;
};
const FIRST: Settings = { theme: 'system', accent: ACCENTS[0].value, side: 220 };
/** The drawings of the charts take it as a color, not as a style. */
export const AccentContext = createContext<string>(FIRST.accent);

const KEY = 'meguri-sample-settings';
/** What is there may be of another time, or not to be read at all. */
function read(): Settings {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (typeof kept !== 'object' || kept === null) return FIRST;
    const { theme, accent, user, side }: { [name in keyof Settings]?: unknown } = kept;
    return {
      theme: THEMES.find(({ id }) => id === theme)?.id ?? FIRST.theme,
      accent: ACCENTS.find(({ value }) => value === accent)?.value ?? FIRST.accent,
      ...(typeof user === 'string' && { user }),
      side: typeof side === 'number' && Number.isFinite(side) ? side : FIRST.side,
    };
  } catch {
    return FIRST;
  }
}
export type Change = (next: Partial<Settings>) => void;
export function useSettings(): [Settings, Change] {
  const [settings, setSettings] = useState(read);
  const change: Change = (next) => {
    const all = { ...settings, ...next };
    setSettings(all);
    try {
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch (error) {
      // They hold until the page is loaded again
      console.warn(error);
    }
  };
  return [settings, change];
}
/** Which panes are open beside a drawing. */
type Panes = { readonly parts: boolean; readonly side: boolean };
const PANES = 'meguri-sample-panes';
export function usePanes(): [Panes, (next: Panes) => void] {
  const [closed, setClosed] = useState(() => localStorage.getItem(PANES) ?? '');
  const change = (next: Panes): void => {
    const now = [...(next.parts ? [] : ['parts']), ...(next.side ? [] : ['side'])].join(' ');
    localStorage.setItem(PANES, now);
    setClosed(now);
  };
  return [{ parts: !closed.includes('parts'), side: !closed.includes('side') }, change];
}
/** How the pages show what there is: below each other, or each on a card. It is one for all of them. */
export type Look = 'list' | 'cards';
const LOOK = 'meguri-sample-look';
export function useLook(): [Look, (next: Look) => void] {
  const [look, setLook] = useState<Look>(() =>
    localStorage.getItem(LOOK) === 'cards' ? 'cards' : 'list',
  );
  const change = (next: Look): void => {
    localStorage.setItem(LOOK, next);
    setLook(next);
  };
  return [look, change];
}
export type { Settings };
