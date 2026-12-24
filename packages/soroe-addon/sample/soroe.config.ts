import { defineConfig } from '@soroe/soroe';

/** A small shop without a framework, to try the addon with (`mise run dev:addon`). */
export default defineConfig({
  title: 'Shop',
  renderer: 'vanilla',
  stories: ['src/**/*.stories.ts'],
  addons: [{ name: '../src/preset.ts', options: { author: 'Mika' } }],
});
