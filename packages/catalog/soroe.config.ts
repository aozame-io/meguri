import { defineConfig } from '@soroe/soroe';

/** The stories of the editor, drawn with Preact (`mise run dev:catalog`). `react/` draws the same ones with React. */
export default defineConfig({
  title: 'meguri',
  renderer: 'preact',
  stories: ['stories/**/*.stories.tsx'],
  addons: [
    '@soroe/addon-a11y',
    '@soroe/soroe/addons/dark-mode',
    '@soroe/soroe/addons/i18n',
    '@soroe/soroe/addons/devtools',
  ],
  // The sample of the addon is built beside it, where the catalog is published (build.ts)
  ...(process.env['MEGURI_WITH_SAMPLE'] === undefined
    ? {}
    : { refs: { soroe: { title: 'meguri in Soroe', url: './soroe' } } }),
  // The stories paint their own background, light or dark as the UI is
  features: { backgrounds: false },
});
