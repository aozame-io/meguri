/** Markdown の検査（`mise run lint:files`）。決まりは @aozame/dev-tools（aozame-io で共通）。 */
import shared from '@aozame/dev-tools/markdownlint';

export default {
  globs: ['**/*.md'],
  gitignore: true,
  config: {
    ...shared,
    // PR のひな形と、カタログの訳（packages/catalog/texts）は、題の無い `##` から始まる
    'first-line-heading': false,
  },
};
