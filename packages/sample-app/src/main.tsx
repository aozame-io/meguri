/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { render } from 'preact';

import '@najimu/ui/styles.css';
import '@najimu/organization/styles.css';
import { App } from './app';
import { browserStore } from './browserStore';
import { load } from './loading';
import { lang, say } from './words';

import './editing.css';
import './maker.css';
import './page.css';

/**
 * Where all of it is kept. For a server, put another `Store` here. What is there is in one language, so each has its own.
 * The name stays, or people lose what they made: a change of the form goes into upgrade.ts.
 */
const store = browserStore(`meguri-sample-4-${lang}`);

document.documentElement.lang = lang;
document.title = say('Sample app', 'サンプルアプリ');
const root = document.querySelector('#app');
if (root !== null) {
  try {
    render(<App store={store} loaded={await load(store)} />, root);
  } catch (error) {
    console.error(error);
    root.textContent = say(
      'What was kept could not be read. Load the page again.',
      '保存した内容を読み込めませんでした。ページを読み込み直してください。',
    );
  }
}
