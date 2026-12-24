# CLAUDE.md

## 開発の入口

- 作業はすべて `mise run <タスク>` で行う（一覧は `mise tasks`）。package.json に scripts は無い。
- コミット・push の前に `mise run check`（CI と同じ検査）を通す。git フックを `LEFTHOOK=0` で飛ばさない。
- `api.osv.dev` に届かない環境では、`mise run audit` は CI に任せる。

## 決まり

- リポジトリのスクリプトはシェルではなく、`bun <ファイル>.ts` で動く TypeScript で書く。例外は `.claude/hooks/session-start.sh` と `scripts/hook-env.sh` だけ。
- lint と整形の決まり（`config/`）は soroe の写し。ここで変えず、soroe で直して写し直す。
- draw.io のコード、図形の素材、アイコン、ひな形、名前、ロゴを使わない。`.drawio` を読み書きできるという説明にだけ名前を使う。
