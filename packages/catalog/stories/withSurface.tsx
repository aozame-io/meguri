/** @jsxImportSource #jsx */
import { ja, UiProvider, zhHans } from '@najimu/ui/preact';
import type { Decorator } from '@soroe/soroe';

import { themeOf } from './themeOf';

import s from './surface.module.css';

const WORDS = { ja, 'zh-Hans': zhHans };

/** Puts each story on the UI's background, light or dark as the UI is, in the language chosen in the toolbar. */
export const withSurface: Decorator = (Story, { globals }) => {
  const { locale } = globals;
  return (
    <UiProvider
      theme={themeOf(globals)}
      words={WORDS}
      locale={typeof locale === 'string' && locale !== '' ? locale : 'en-US'}
    >
      <div className={s['surface']}>
        <Story />
      </div>
    </UiProvider>
  );
};
