import type { Preview } from '@soroe/soroe';

import '@najimu/theme/fonts.css';
import '@najimu/theme/styles.css';
import { withSurface } from '../stories/withSurface';
import { LOCALES } from '../texts/language';
import { translate } from '../texts/translate';

const frame = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
/** What was scrolled last is found at its old place until it is painted: axe took a field there for one that is covered. */
async function painted(): Promise<void> {
  await frame();
  await frame();
}

const preview: Preview = {
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    // 24px targets are in WCAG 2.2 AA; axe leaves that rule off
    a11y: { test: 'error', rules: { 'target-size': { enabled: true } } },
    controls: { expanded: true },
    docs: { translate },
    // Each story is drawn, played, checked for accessibility and compared in all three
    visual: {
      modes: {
        light: { theme: 'Light' },
        dark: { theme: 'Dark' },
        phone: { theme: 'Light', viewport: '375x667' },
      },
    },
    i18n: { defaultLocale: 'en-US', locales: LOCALES },
  },
  decorators: [withSurface],
  afterEach: painted,
};

export default preview;
