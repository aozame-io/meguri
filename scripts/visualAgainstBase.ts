/**
 * カタログの見た目を、PR の向き先（base）と比べる（CI。`mise run test:visual:base`）。基準の画像はコミットしない。
 *
 *   1. base の作業ツリーで、base のカタログを全部撮る
 *   2. いまの作業ツリーで撮り直して比べる。違うストーリーがあれば落ち、visual-report/index.html に並ぶ
 *
 * 同じマシン、同じ Chrome で両方を撮るので、OS やフォントの違いによる差が入らない。
 * base に無いストーリーは「新規」として載せるだけで落とさない。
 * 使い方: bun scripts/visualAgainstBase.ts <base の作業ツリー> [レポートの置き場]
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const CATALOG = 'packages/catalog';

const [baseArg, reportArg = 'visual-report'] = process.argv.slice(2);
if (baseArg === undefined) {
  console.error('base の作業ツリーを渡す');
  process.exit(2);
}
const base = resolve(baseArg);
const report = resolve(reportArg);
const snapshots = await mkdtemp(join(tmpdir(), 'meguri-visual-'));
try {
  if (await Bun.file(join(base, CATALOG, 'package.json')).exists()) {
    await Bun.$`bun install --frozen-lockfile --ignore-scripts`.cwd(base);
    // base で落ちるストーリーがあっても、撮れた分を基準にする
    await Bun.$`bunx --bun soroe test --update --snapshots ${snapshots} --report ${join(snapshots, 'report')}`
      .cwd(join(base, CATALOG))
      .nothrow();
  }
  const { exitCode } =
    await Bun.$`bunx --bun soroe test --visual --missing skip --snapshots ${snapshots} --report ${report}`
      .cwd(CATALOG)
      .nothrow();
  process.exitCode = exitCode;
} finally {
  await rm(snapshots, { recursive: true, force: true });
}
