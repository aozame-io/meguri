/** 整形の設定（`mise run fmt`）。決まりは @aozame/dev-tools（aozame-io で共通）。ここにはこのリポジトリだけのことを書く。 */
import shared from '@aozame/dev-tools/oxfmt';

export default {
  ...shared,
  // oxlint-suppressions.json は bun lint が書く
  ignorePatterns: ['**/node_modules', '**/coverage', 'dist', 'oxlint-suppressions.json'],
};
