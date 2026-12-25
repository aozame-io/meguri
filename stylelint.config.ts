/**
 * CSS の検査（`mise run lint`）。Bun の lint は CSS を読まないので Stylelint で見る。
 *
 * 決まりは @aozame/dev-tools（aozame-io で共通）。ここに足すのは、このリポジトリだけのこと。
 * soroe/*: 値は Soroe UI のトークンで書く（scripts/stylelint/tokenRules.ts）
 */
import shared from '@aozame/dev-tools/stylelint';
import type { Config } from 'stylelint';

import tokenRules from './scripts/stylelint/tokenRules';

export default {
  ...shared,
  plugins: tokenRules,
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
