# npm に公開する手順

出すのは `@meguri-dev/core`、`meguri`、`@meguri-dev/soroe-addon` の 3 つです。版はいつも 3 つで同じにします。

公開は「承認待ちに置く」と「承認する」の 2 段階です。置いただけでは、まだだれにも見えません。承認は、2 段階認証を持つ人だけができます。

## 最初の公開の前に 1 度だけ

- [ ] 名前の商標を確かめる
- [ ] npm に `meguri-dev` という organization を[作る](https://www.npmjs.com/org/create)
- [ ] リポジトリを公開にする。README のリンクが開けるようになり、npm に「このリポジトリから作った」という証明（provenance）も付く。非公開のままだと証明は付かない

## 最初の公開

自動の仕組み（trusted publisher）は、パッケージが npm にできてからでないと登録できません。最初だけ手元から出します。

`npm` のコマンドだけは Node が要ります。開発には使わないので `mise install` では入りません。手元に無ければ、頭に `mise exec node@26.15.1 --` を付けて動かします。

1. 下の「毎回の手順」の 1 で、版を `0.1.0-alpha.0` にする
2. main を手元に取り、`npm login` のあとで `mise run release:stage` を動かす。空のプロジェクトに入れて動くかも、ここで確かめる
3. npm の画面の Staged Packages で中身を見て、`@meguri-dev/core`、`meguri`、`@meguri-dev/soroe-addon` の順に承認する。あとの 2 つは前のものを使うので、順番を変えない
4. それぞれのパッケージに、GitHub Actions からの公開を登録する。許すのは承認待ちに置くことだけにする

   ```sh
   npm trust github @meguri-dev/core --file release.yml --repo aozame-io/meguri --allow-stage-publish
   npm trust github meguri --file release.yml --repo aozame-io/meguri --allow-stage-publish
   npm trust github @meguri-dev/soroe-addon --file release.yml --repo aozame-io/meguri --allow-stage-publish
   ```

5. それぞれの Settings → Publishing access で「Require two-factor authentication and disallow tokens」を選ぶ
6. `docs/` の 3 つの言語の `editor.md` と `README.md` から「まだ npm にありません」を消す

まだ無いパッケージを承認待ちに置くと、中身の無い `0.0.0-stage` という版だけが先に公開されます。名前はこの時点で見えます。

登録した公開元は、2 日以内に 1 度使わないと期限が切れます。登録したら、続けて次の版を 1 つ出します。

## 毎回の手順

1. `mise run release:version 0.1.0-alpha.1` で 3 つの版を書き換え、PR で main に入れる
2. GitHub の Actions で「公開の準備」を main で動かす。`mise run release:stage` と同じことをする
3. npm の画面で中身を見て、`@meguri-dev/core` から順に承認する
4. 入れて動くか確かめる: 空のフォルダで `bun add meguri@alpha @soroe/ui@alpha react`

版の書き方で、npm での印が決まります。`0.1.0-alpha.1` は `alpha`、`0.1.0` は `latest` です。ただし、最初に出した版には `latest` も付きます。

## 気を付けること

- 公開した版は、同じ番号で出し直せない。間違えたら次の番号で出す
- `@soroe/ui` の `latest` は、いまは古い `0.0.5`（2026 年 12 月 25 日）。pnpm と bun は、印を書かずに入れるとこれを選び、エディターと合わない。使い方の説明では必ず `@soroe/ui@alpha` と書く。soroe が `latest` を付け直したら、この注意を消す
- `@soroe/ui` の `>=0.1.0-alpha.8` という指定は、`0.2.0-alpha.0` のような次の試しの版を含まない。soroe がそこへ進んだら、版を上げて出し直す

## 元にした資料

- [npm: Staged publishing](https://docs.npmjs.com/staged-publishing)
- [npm: Trusted publishers](https://docs.npmjs.com/trusted-publishers)
