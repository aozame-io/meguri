/** Starts the app in its page. */
import '@najimu/theme/fonts.css';
import { startPwa } from '@okeru/pwa';

import { jsx, render } from '#jsx';

import { App } from './app';
import { wasOpen } from './kept';
import { watchKeyboard } from './keyboard';
import { hasDrawing } from './link';
import { watchOutside } from './outside';
import { isAppleTouch } from './platform';
import { createSession } from './session';
import { keptShelf } from './shelf';
import { languageOf, wordsIn } from './words';

import './page.css';

const language = languageOf(navigator.languages);
const root = document.querySelector('#app');
document.documentElement.lang = language;
const words = wordsIn(language);
// It opens without a network from the second time on
const pwa = startPwa();
const shelf = keptShelf();
const session = createSession(words, shelf);
// An iPhone or an iPad ends the app while another one is in front: there it goes on where it was
await session.start(wasOpen(), isAppleTouch() ? 'last' : undefined);
const follow = async (): Promise<void> => {
  if (hasDrawing(location.hash)) await session.follow(location.hash);
};
// Before the first picture of the app, which would be an empty drawing
await follow();
addEventListener('hashchange', () => void follow());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void session.keep();
});
watchOutside(() => session.look());
watchKeyboard(document.documentElement);
if (root !== null) {
  // What stands there until the start would stay below the app, and the page could be scrolled to it
  root.replaceChildren();
  render(jsx(App, { language, words, session, shelf, pwa }), root);
}
