/** サイトの置き場所と、載せるもの。VitePress の設定と scripts/site.ts の両方が読む。 */
export const REPO = 'https://github.com/aozame-io/meguri';

/** 公開先。移すときはここと、docs/ と README.md の URL を書き換える */
export const SITE = 'https://aozame-io.github.io/meguri/';

/** サイトを置くパス（`/meguri/`）。VitePress の base */
export const BASE = new URL(SITE).pathname;

/**
 * インストールして使うアプリの場所。**動かさない。** 変えると、入れた人のアプリが別のものとして扱われる。
 * サービスワーカーがガイドのページまで受け持たないように、専用のフォルダに置く。
 */
export const APP_DIR = 'app';

/** 試せるもののフォルダ。`<SITE>demo/<名前>/` で開く */
export const DEMO_DIR = 'demo';

/** AI が使う道具（packages/cli）のフォルダ。中の `meguri.mjs` 1 つで動く */
export const CLI_DIR = 'cli';

/** 束ねて配る、他の人のコードのライセンス。ページの下から開く */
export const LICENSES = 'licenses.txt';

/** `docs/` のリンクが指してよい、ガイドのページではないもの */
export const PLACES = [
  APP_DIR,
  `${CLI_DIR}/meguri.mjs`,
  ...['editor', 'workflow', 'react', 'catalog'].map((name) => `${DEMO_DIR}/${name}`),
];
