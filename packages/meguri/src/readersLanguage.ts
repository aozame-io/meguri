/**
 * The words in the first language of the browser that there are words for, else in English. It takes the place of
 * languages.ts in an app that is bundled with the condition `meguri-one-language`, so that the others are not loaded.
 */
import type { Language } from '@meguri-dev/core/internal';

import type { DiagramWords } from './words';

const FILES = {
  en: () => import('./wordsEn'),
  ja: () => import('./wordsJa'),
  zh: () => import('./wordsZh'),
} as const satisfies Record<Language, () => Promise<object>>;

const isKnown = (name: string): name is Language => Object.hasOwn(FILES, name);
const language =
  navigator.languages.map((tag) => tag.toLowerCase().split('-')[0] ?? '').find(isKnown) ?? 'en';
const loaded: Partial<Record<string, DiagramWords>> = await FILES[language]();
const words = loaded[language];
if (words === undefined) throw new Error(`no words: ${language}`);

/** Whichever language is asked for: only this one is there. */
export const wordsIn = (): DiagramWords => words;
