import { runInWindow } from '@meguri-dev/window';

import { beginApp } from './app';
import { rulesIn } from './rules';
import { wordsFor } from './words';

/** The program that the window begins. */
import css from '@meguri-dev/core/stage.css' with { type: 'text' };

await runInWindow({
  rules: rulesIn(css),
  begin(window, language) {
    beginApp(window, wordsFor(language));
  },
});
