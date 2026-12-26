/** Starts the demo in its page. */
import '@najimu/ui/styles.css';
import { jsx, render } from '#jsx';

import { Demo } from './demo';
import { drawingsIn, screenListIn, screensIn } from './drawings';
import { languageOf, wordsIn } from './words';

import './page.css';

const language = languageOf(navigator.languages);
const words = wordsIn(language);
document.documentElement.lang = language;
document.title = `meguri – ${words.title}`;
const root = document.querySelector('#demo');
if (root !== null) {
  const drawings = await drawingsIn(words);
  const screens = screensIn(words);
  render(jsx(Demo, { language, words, drawings, screens, screenList: screenListIn(words) }), root);
}
