/** Starts the app in its page. */
import '@najimu/theme/fonts.css';
import '@najimu/ui/styles.css';
import { startPwa } from '@okeru/okeru';

import { jsx, render } from '#jsx';

import { App } from './app';
import { createSession } from './session';
import { languageOf, wordsIn } from './words';

import './page.css';

const language = languageOf(navigator.languages);
const root = document.querySelector('#app');
document.documentElement.lang = language;
const words = wordsIn(language);
// Only in a window that draws: a browser does not even load it
if ('drawingLayer' in globalThis) {
  const { drawInWindow } = await import('./drawn');
  await drawInWindow();
}
// It opens without a network from the second time on
const pwa = startPwa();
if (root !== null) render(jsx(App, { language, words, session: createSession(words), pwa }), root);
