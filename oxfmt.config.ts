/** 整形の設定（`mise run fmt`）。決まりは config/oxfmt.js（soroe と共通）。ここにはこのリポジトリだけのことを書く。 */
import shared from './config/oxfmt';

export default {
  ...shared,
  ignorePatterns: ['**/node_modules', '**/coverage', 'dist'],
};
