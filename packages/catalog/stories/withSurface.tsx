/** @jsxImportSource #jsx */
import { ja, UiProvider, zhHans } from '@najimu/ui/preact';
import type { Decorator } from '@soroe/soroe';

import { themeOf } from './themeOf';

import s from './surface.module.css';

const WORDS = { ja, 'zh-Hans': zhHans };
/** The color of meguri, as in the app. */
const TOKENS = { accent: { light: '#5b5bd6', dark: '#8f8ff0' } };

/** Puts each story on the UI's background, light or dark as the UI is, in the language chosen in the toolbar. */
export const withSurface: Decorator = (Story, { globals }) => {
  const { locale } = globals;
  return (
    <UiProvider
      theme={themeOf(globals)}
      tokens={TOKENS}
      words={WORDS}
      locale={typeof locale === 'string' && locale !== '' ? locale : 'en-US'}
    >
      <div className={s['surface']}>
        <Story />
      </div>
    </UiProvider>
  );
};
