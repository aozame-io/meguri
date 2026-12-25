/**
 * CSS の検査（`mise run lint`）。Bun の lint は CSS を読まないので Stylelint で見る。決まりは soroe と同じ。
 *
 * - standard: 書き間違い・使われなくなった書き方・表記の揺れ
 * - recess-order: プロパティの並び（位置 → 箱 → 文字 → 見た目）を揃え、差分を読みやすくする
 * - soroe/*: 値は Soroe UI のトークンで書く（scripts/stylelint/tokenRules.ts）
 */
import type { Config } from 'stylelint';

import tokenRules from './scripts/stylelint/tokenRules';

export default {
  extends: ['stylelint-config-standard', 'stylelint-config-recess-order'],
  plugins: tokenRules,
  ignoreFiles: ['**/node_modules/**', 'coverage/**', 'dist/**'],
  reportNeedlessDisables: true,
  reportInvalidScopeDisables: true,
  reportDescriptionlessDisables: true,
  rules: {
    'selector-class-pattern': [
      '^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:(?:__|--)[a-z0-9]+(?:-[a-z0-9]+)*)*$',
      { message: (selector: string) => `クラス名はケバブケースにする: ${selector}` },
    ],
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
