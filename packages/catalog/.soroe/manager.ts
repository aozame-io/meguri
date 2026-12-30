import { addons } from '@soroe/soroe/manager';

import { NAMES } from '../texts/labels';
import { languageOf } from '../texts/language';
import { TITLES } from '../texts/titles';

let globals = (): Record<string, unknown> => ({});

addons.setConfig({
  // A first visit shows the editor in the reader's language
  componentLocale: 'browser',
  sidebar: {
    renderLabel: ({ name, type }) =>
      (type === 'story' || type === 'docs' ? NAMES : TITLES)[languageOf(globals())]?.[name],
  },
});
addons.register('meguri/labels', (api) => {
  globals = () => api.getGlobals();
});
