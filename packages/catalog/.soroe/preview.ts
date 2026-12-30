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

/**
 * What the editor keeps in the browser, as the pen that was used last, is kept for one story only. The pages of the stories
 * run beside each other and share the storage: the pen of one drew the lines of another.
 */
const kept = new Map<string, string>();
// oxlint-disable-next-line typescript/unbound-method -- 下で、呼ばれた保存先を this にして呼ぶ
const { getItem, setItem } = Storage.prototype;
const isOurs = (key: string): boolean => key.startsWith('meguri.');
Storage.prototype.getItem = function get(key) {
  return isOurs(key) ? (kept.get(key) ?? null) : getItem.call(this, key);
};
Storage.prototype.setItem = function set(key, value) {
  if (isOurs(key)) kept.set(key, value);
  else setItem.call(this, key, value);
};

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
      // A dot or two of the edges and letters comes out different now and then, with the same code. A real change is more
      maxDiffPixels: 4,
      modes: {
        light: { theme: 'Light' },
        dark: { theme: 'Dark' },
        phone: { theme: 'Light', viewport: '375x667' },
      },
    },
    i18n: { defaultLocale: 'en-US', locales: LOCALES },
  },
  decorators: [withSurface],
  beforeEach: () => {
    kept.clear();
  },
  afterEach: painted,
};

export default preview;
