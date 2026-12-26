/**
 * CSS の検査（`mise run lint`）。Bun の lint は CSS を読まないので Stylelint で見る。
 *
 * 決まりは @aozame/dev-tools（aozame-io で共通）。ここに足すのは、このリポジトリだけのこと。
 * soroe/*: 値は Soroe UI（@soroe/ui）のトークンで書く
 */
import { join } from 'node:path';

import shared from '@aozame/dev-tools/stylelint';
import tokenRules from '@aozame/dev-tools/token-rules';
import type { Config } from 'stylelint';

export default {
  ...shared,
  plugins: tokenRules({
    namespace: 'soroe',
    prefix: '--soroe-',
    source: '--soroe-base-',
    tokens: join(import.meta.dir, 'node_modules/@soroe/ui/styles.css'),
    // 書かない種類は見なくなるので、全部書く
    use: {
      color: '--soroe-*',
      fontSize: '--soroe-text-*',
      font: '--soroe-text-*・--soroe-weight-*・--soroe-font',
      fontWeight: '--soroe-weight-*',
      fontFamily: '--soroe-font・--soroe-font-mono',
      space: '--soroe-space-*',
      radius: '--soroe-radius-*',
      shadow: '--soroe-shadow-*',
      layer: '--soroe-layer-*',
      motion: '--soroe-motion-*',
    },
    globals: [':global(.sb-unstyled *)'],
    decidedIn: '@soroe/ui',
    url: 'https://github.com/aozame-io/soroe/blob/main/packages/ui-catalog/dom/docs/Rules.mdx',
  }),
  ignoreFiles: ['**/node_modules/**', 'coverage/**', 'dist/**'],
  rules: {
    ...shared.rules,
    'selector-pseudo-class-no-unknown': [true, { ignorePseudoClasses: ['global'] }],
    // Safari と、Mac と Linux の WebView は、前置きの付いた名前しか知らない
    'property-no-vendor-prefix': [true, { ignoreProperties: ['-webkit-user-select'] }],
    'soroe/token-values': true,
    'soroe/known-tokens': true,
  },
  overrides: [
    {
      files: ['packages/meguri/**/*.css'],
      rules: { 'soroe/modules-only': true, 'soroe/both-directions': true },
    },
    {
      // Soroe UI の無いページでも使うので、紙の上の色と、トークンが無いときの値を書く
      files: ['packages/core/src/stage.css'],
      rules: { 'soroe/token-values': null, 'soroe/both-directions': true },
    },
  ],
} satisfies Config;
