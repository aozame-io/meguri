/**
 * 開いている PR のカタログを、公開するサイトの preview/<PR の番号>/ に入れる（.github/workflows/site.yml が使う）。
 *
 *   bun scripts/previews.ts collect <サイトのフォルダ>   preview.yml が作ったものと、最後の開発レポートを取ってきて入れる
 *   bun scripts/previews.ts tell <サイトのフォルダ>      公開できたら、PR のコミットに、開く URL を付ける
 *
 * PR のコードはここでは動かさない。よそのリポジトリ（fork）から来たものは、アプリと同じ場所で開かれるので載せない。
 * 取れないものがあっても、サイトの公開は止めない。
 */
import { join } from 'node:path';

import { DEV_REPORT_DIR, PREVIEW_DIR, SITE } from '../site/meta';

const CONTEXT = 'カタログのプレビュー';
/** どのコミットのものか */
const COMMIT = 'commit.txt';

const [task, dist] = process.argv.slice(2);
const repo = process.env['GITHUB_REPOSITORY'];
if (repo === undefined || dist === undefined || (task !== 'collect' && task !== 'tell')) {
  console.error(
    '使い方: GITHUB_REPOSITORY=<持ち主/名前> bun scripts/previews.ts collect|tell <サイトのフォルダ>',
  );
  process.exit(2);
}

/** `jq` が 1 行ずつ出したもの */
async function ask(path: string, jq: string): Promise<string[]> {
  const text = await Bun.$`gh api ${`repos/${repo}/${path}`} --jq ${jq}`.text();
  return text.split('\n').filter((line) => line !== '');
}

/** その名前で一番新しいものを `to` に広げ、作ったコミットを返す。`from` は、このリポジトリの中のどれを使うか（jq の条件） */
async function fetchLatest(name: string, from: string, to: string): Promise<string | undefined> {
  const [latest] = await ask(
    `actions/artifacts?name=${name}&per_page=100`,
    `[.artifacts[] | select((.expired | not) and .workflow_run.head_repository_id == .workflow_run.repository_id and ${from})] | sort_by(.created_at) | last // empty | "\\(.workflow_run.id) \\(.workflow_run.head_sha)"`,
  );
  const [run, sha] = latest?.split(' ') ?? [];
  if (run === undefined || sha === undefined) return undefined;
  await Bun.$`gh run download ${run} --repo ${repo} --name ${name} --dir ${to}`.quiet();
  return sha;
}

async function collect(site: string): Promise<void> {
  const pulls = await ask(
    'pulls?state=open&per_page=100',
    '.[] | select(.head.repo.id == .base.repo.id) | .number',
  );
  const all = [
    fetchLatest('dev-report', '.workflow_run.head_branch == "main"', join(site, DEV_REPORT_DIR)),
    ...pulls.map(async (number) => {
      const to = join(site, PREVIEW_DIR, number);
      const sha = await fetchLatest(`catalog-preview-${number}`, 'true', to);
      if (sha === undefined) return;
      await Bun.write(join(to, COMMIT), sha);
      console.log(`#${number}: ${sha}`);
    }),
  ];
  const done = await Promise.allSettled(all);
  done.forEach((result) => {
    if (result.status === 'rejected')
      console.log(`::warning::載せられなかった: ${String(result.reason)}`);
  });
}

async function tell(site: string): Promise<void> {
  const files = await Array.fromAsync(
    new Bun.Glob(`${PREVIEW_DIR}/*/${COMMIT}`).scan({ cwd: site }),
  );
  await Promise.all(
    files.map(async (file) => {
      const sha = await Bun.file(join(site, file)).text();
      const told = await ask(`commits/${sha}/statuses?per_page=100`, '.[].context');
      if (told.includes(CONTEXT)) return;
      const url = `${SITE}${file.slice(0, -COMMIT.length)}`;
      await Bun.$`gh api repos/${repo}/statuses/${sha} -f state=success -f context=${CONTEXT} -f description=${'「Details」で開く。main との違いも見られる'} -f target_url=${url}`.quiet();
      console.log(url);
    }),
  );
}

const run = task === 'collect' ? collect : tell;
await run(dist);
