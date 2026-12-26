/** `dev-tools`（@aozame/dev-tools）の、このリポジトリだけの設定。 */
import type { DevToolsConfig } from '@aozame/dev-tools';

export default {
  rust: {
    needs: [
      {
        // 窓は OS の WebView を使う。無い Linux でも、ほかの crate は見られるようにする
        manifests: ['packages/shell/host/Cargo.toml', 'packages/layer/host/Cargo.toml'],
        platform: 'linux',
        command: ['pkg-config', '--exists', 'webkit2gtk-4.1'],
        why: 'libwebkit2gtk-4.1-dev が無い',
      },
    ],
  },
} satisfies DevToolsConfig;
