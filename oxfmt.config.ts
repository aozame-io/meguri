/** 整形の設定（`mise run fmt`）。決まりは @aozame/dev-tools（aozame-io で共通）。ここにはこのリポジトリだけのことを書く。 */
import shared from '@aozame/dev-tools/oxfmt';

export default {
  ...shared,
  // AWS のアイコンは、手を加えずに置く決まり（CC BY-ND）
  // glue.* は wasm-bindgen が作ったまま置く（mise run lint:painter が比べる）
  ignorePatterns: [
    '**/node_modules',
    '**/coverage',
    'dist',
    'site/.vitepress/{cache,dist}',
    'packages/core/src/painter/glue.*',
    'packages/aws-icons/icons/*.json',
  ],
};
