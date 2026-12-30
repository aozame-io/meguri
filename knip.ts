/** 未使用のファイル・export・依存の検査（`mise run lint:unused`）。 */
import shared from '@aozame/dev-tools/knip';
import type { KnipConfig } from 'knip';

export default {
  ...shared,
  // `#jsx/*` は、JSX の変換が作る import だけが使う
  ignoreIssues: {
    'packages/meguri/package.json': ['subpaths'],
    'packages/app/package.json': ['subpaths'],
    'packages/demo/package.json': ['subpaths'],
    'packages/page/package.json': ['subpaths'],
    'packages/catalog/package.json': ['subpaths'],
  },
  workspaces: {
    '.': {
      // oxfmt.config.ts は bun fmt が、dev-tools.config.ts は dev-tools が、sodatsu.config.ts は site.yml の Sodatsu が読む
      entry: ['scripts/*.ts', 'tests/**/*.test.ts', '*.config.ts'],
      project: ['*.ts', 'scripts/**/*.ts', 'tests/**/*.ts'],
      // packages/meguri/tests/sampleApp.ts が、試験のアプリに名前で入れる
      ignoreDependencies: ['react', 'react-dom'],
    },
    // pack.ts が 3 つの入口を束ねる
    'packages/core': {
      // scripts/viewerCode.ts が、場所で束ねて src/viewer/code.ts にする
      entry: ['src/viewer/main.ts'],
      project: ['**/*.ts'],
      // scripts/fontCutter.ts が、中の WebAssembly を場所で読む
      ignoreDependencies: ['harfbuzzjs'],
    },
    // pack.ts がフレームワークごとに束ねる（runtime.* は package.json の imports が条件で選ぶ）
    'packages/meguri': {
      entry: ['src/runtime.*.ts'],
      project: ['**/*.{ts,tsx}'],
    },
    // soroe が設定とストーリーを場所で読み、react/bunfig.toml が reactPlugin.ts を読む
    'packages/catalog': {
      entry: [
        'soroe.config.ts',
        'react/soroe.config.ts',
        '.soroe/{manager,preview}.ts',
        'react/.soroe/{manager,preview}.ts',
        'react/reactPlugin.ts',
        'stories/**/*.stories.tsx',
      ],
      project: ['**/*.{ts,tsx}', '.soroe/*.ts', 'react/.soroe/*.ts'],
      // soroe.config.ts の addons に名前で書く
      ignoreDependencies: ['@soroe/addon-a11y'],
    },
    // soroe が preset と、試すためのカタログ（sample/）を場所で読む。page.ts は preset の書くファイルが読む
    'packages/soroe-addon': {
      // tests/browser.test.ts が tests/elsewherePage.ts をパスで束ねる
      entry: [
        'src/page.ts',
        'sample/soroe.config.ts',
        'sample/src/*.stories.ts',
        'tests/elsewherePage.ts',
      ],
      project: ['**/*.ts', '**/*.tsx'],
    },
    // build.ts が src/main.ts を、tests/window/run.ts が隣の page.ts をパスで束ねる
    'packages/app': {
      entry: ['src/main.ts', 'tests/window/page.ts'],
      project: ['**/*.{ts,tsx}'],
      // meguri/math が、使うアプリに入れてもらって読む
      ignoreDependencies: ['mathjax-full'],
    },
    // build.ts が src/main.ts をパスで束ねる
    'packages/cli': {
      entry: ['src/main.ts'],
      project: ['**/*.ts'],
      // src/packed.ts が書体のファイルを場所で読む
      ignoreDependencies: ['@expo-google-fonts/arimo', '@expo-google-fonts/noto-sans-jp'],
    },
    // build.ts が src/main.ts をパスで束ねる
    'packages/demo': {
      entry: ['src/main.ts'],
      project: ['**/*.{ts,tsx}'],
    },
    // build.ts が src/main.ts をパスで束ねる
    'packages/page': {
      entry: ['src/main.ts'],
      project: ['**/*.{ts,tsx}'],
    },
  },
} satisfies KnipConfig;
