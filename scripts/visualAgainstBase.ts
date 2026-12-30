/**
 * カタログの見た目を、PR の向き先（base）と比べる（CI。`mise run test:visual:base`）。基準の画像はコミットしない。
 *
 *   1. base の作業ツリーで、base のカタログを全部撮る
 *   2. いまの作業ツリーで撮り直して比べる。違うストーリーがあれば落ち、visual-report/index.html に並ぶ
 *
 * 同じマシン、同じ Chrome で両方を撮るので、OS やフォントの違いによる差が入らない。
 * Chrome は、塗ってある面の一部だけを塗り直すことがあり、同じコードでもアイコンの縁などが少し違って出る。
 * それを切る設定で起こす。soroe には Chrome の引数を渡す口が無いので、間に小さな起動役を挟む。
 * base に無いストーリーは「新規」として載せるだけで落とさない。
 * 使い方: bun scripts/visualAgainstBase.ts <base の作業ツリー> [レポートの置き場]
 */
import { chmod, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const CATALOG = 'packages/catalog';

/** 毎回同じに塗る Chrome を起こすファイル。Bun は Chrome とパイプで話すので、`exec` で入れ替わる。 */
async function steadyChrome(folder: string): Promise<string> {
  const chrome =
    process.env['BUN_CHROME_PATH'] ??
    ['google-chrome', 'chromium', 'chrome']
      .map((name) => Bun.which(name))
      .find((at) => at !== null);
  if (chrome === undefined) throw new Error('Chrome が無い。BUN_CHROME_PATH に置き場所を書く');
  const path = join(folder, 'chrome');
  await Bun.write(path, `#!/bin/sh\nexec '${chrome}' --disable-partial-raster "$@"\n`);
  await chmod(path, 0o755);
  return path;
}

const [baseArg, reportArg = 'visual-report'] = process.argv.slice(2);
if (baseArg === undefined) {
  console.error('base の作業ツリーを渡す');
  process.exit(2);
}
const base = resolve(baseArg);
const report = resolve(reportArg);
const work = await mkdtemp(join(tmpdir(), 'meguri-visual-'));
const snapshots = join(work, 'snapshots');
try {
  const chrome = await steadyChrome(work);
  if (await Bun.file(join(base, CATALOG, 'package.json')).exists()) {
    await Bun.$`bun install --frozen-lockfile --ignore-scripts`.cwd(base);
    // base で落ちるストーリーがあっても、撮れた分を基準にする
    await Bun.$`bunx --bun soroe test --browser ${chrome} --update --snapshots ${snapshots} --report ${join(work, 'report')}`
      .cwd(join(base, CATALOG))
      .nothrow();
  }
  const { exitCode } =
    await Bun.$`bunx --bun soroe test --browser ${chrome} --visual --missing skip --snapshots ${snapshots} --report ${report}`
      .cwd(CATALOG)
      .nothrow();
  process.exitCode = exitCode;
} finally {
  await rm(work, { recursive: true, force: true });
}
