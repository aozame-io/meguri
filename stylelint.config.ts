/**
 * CSS の検査（`mise run lint`）。Bun の lint は CSS を読まないので Stylelint で見る。
 *
 * 決まりは @aozame/dev-tools（aozame-io で共通）。ここに足すのは、このリポジトリだけのこと。
 * najimu/*: 値は Najimu（@najimu/ui）のトークンで書く
 */
import { join } from 'node:path';

import shared from '@aozame/dev-tools/stylelint';
import tokenRules from '@aozame/dev-tools/token-rules';
import type { Config } from 'stylelint';

export default {
  ...shared,
  plugins: tokenRules({
    namespace: 'najimu',
    prefix: '--najimu-',
    source: '--najimu-base-',
    tokens: join(import.meta.dir, 'node_modules/@najimu/ui/styles.css'),
    // 書かない種類は見なくなるので、全部書く
    use: {
      color: '--najimu-*',
      fontSize: '--najimu-text-*',
      font: '--najimu-text-*・--najimu-weight-*・--najimu-font',
      fontWeight: '--najimu-weight-*',
      fontFamily: '--najimu-font・--najimu-font-mono',
      space: '--najimu-space-*',
      radius: '--najimu-radius-*',
      shadow: '--najimu-shadow-*',
      layer: '--najimu-layer-*',
      motion: '--najimu-motion-*',
    },
    globals: [':global(.sb-unstyled *)'],
    decidedIn: '@najimu/ui',
    url: 'https://aozame-io.github.io/najimu/catalog/?path=/docs/design-system-tokens--docs',
  }),
  ignoreFiles: ['**/node_modules/**', 'coverage/**', 'dist/**', 'site/.vitepress/{cache,dist}/**'],
  rules: {
    ...shared.rules,
    'selector-pseudo-class-no-unknown': [true, { ignorePseudoClasses: ['global'] }],
    // Safari と、Mac と Linux の WebView は、前置きの付いた名前しか知らない
    'property-no-vendor-prefix': [true, { ignoreProperties: ['-webkit-user-select'] }],
    'najimu/token-values': true,
    'najimu/known-tokens': true,
  },
  overrides: [
    {
      files: ['packages/meguri/**/*.css'],
      rules: { 'najimu/modules-only': true, 'najimu/both-directions': true },
    },
    {
      // Najimu の無いページでも使うので、紙の上の色と、トークンが無いときの値を書く
      files: ['packages/core/src/stage.css'],
      rules: { 'najimu/token-values': null, 'najimu/both-directions': true },
    },
    {
      // Najimu の無いページでも使うので、トークンが無いときの値を書く
      files: ['packages/meguri/src/formFields.module.css'],
      rules: { 'najimu/token-values': null },
    },
  ],
} satisfies Config;
