# npm に公開する手順

出すのは `@meguri-dev/core`、`meguri`、`@meguri-dev/soroe-addon` の 3 つです。版はいつも 3 つで同じにします。

公開は「承認待ちに置く」と「承認する」の 2 段階です。置いただけでは、まだだれにも見えません。承認は、2 段階認証を持つ人だけができます。

## 最初の公開の前に 1 度だけ

- [ ] 名前の商標を確かめる

## 最初の公開

自動の仕組み（trusted publisher）は、パッケージが npm にできてからでないと登録できません。最初だけ、鍵で出すか、手元から出します。版は `0.1.0-alpha.0` にしてあります。

鍵で出す方法は、ブラウザーだけでできます。

1. [npm](https://www.npmjs.com/) の右上のアイコン → Access Tokens で「Generate New Token」を押し、鍵を作る。Packages and scopes は「Read and write (stage only)」と「All Packages」、期限は 1 日にする。「Bypass two-factor authentication」と Organizations には触らない
2. GitHub の [Secrets](https://github.com/aozame-io/meguri/settings/secrets/actions/new) に、`NPM_STAGE_TOKEN` という名前で鍵を入れる
3. [公開の準備](https://github.com/aozame-io/meguri/actions/workflows/release.yml)を main で動かす。空のプロジェクトに入れて動くかも、ここで確かめる
4. 終わったら、npm の鍵と GitHub の Secret を両方消す

手元から出すときは、main を取り、`npm login` のあとで `mise run release:stage` を動かします。`npm` のコマンドには Node が要ります。開発には使わないので `mise install` では入りません。手元に無ければ、頭に `mise exec node@26.15.1 --` を付けて動かします。

どちらの方法でも、続きは同じです。

1. npm の画面の Staged Packages で中身を見て、`@meguri-dev/core`、`meguri`、`@meguri-dev/soroe-addon` の順に承認する。あとの 2 つは前のものを使うので、順番を変えない
2. それぞれのパッケージの Settings → Trusted publisher に、GitHub Actions からの公開を登録する。リポジトリは `aozame-io/meguri`、ファイルは `release.yml`。許すのは承認待ちに置くことだけにする。コマンドなら次のとおり

   ```sh
   npm trust github @meguri-dev/core --file release.yml --repo aozame-io/meguri --allow-stage-publish
   npm trust github meguri --file release.yml --repo aozame-io/meguri --allow-stage-publish
   npm trust github @meguri-dev/soroe-addon --file release.yml --repo aozame-io/meguri --allow-stage-publish
   ```

3. それぞれの Settings → Publishing access で「Require two-factor authentication and disallow tokens」を選ぶ
4. `docs/` の 3 つの言語の `start.md`、`editor.md`、`workflow.md`、`forms.md`、`README.md`、`examples/` の 2 つの `README.md` から「まだ npm にありません」を消す

まだ無いパッケージを承認待ちに置くと、中身の無い `0.0.0-stage` という版だけが先に公開されます。名前はこの時点で見えます。

登録した公開元は、2 日以内に 1 度使わないと期限が切れます。登録したら、続けて次の版を 1 つ出します。

## 毎回の手順

1. `mise run release:version 0.1.0-alpha.1` で 3 つの版を書き換え、PR で main に入れる
2. GitHub の Actions で「公開の準備」を main で動かす。`mise run release:stage` と同じことをする
3. npm の画面で中身を見て、`@meguri-dev/core` から順に承認する
4. 入れて動くか確かめる: 空のフォルダで `bun add meguri@alpha @najimu/ui@0.2.1-alpha.11 react`

版の書き方で、npm での印が決まります。`0.1.0-alpha.1` は `alpha`、`0.1.0` は `latest` です。ただし、最初に出した版には `latest` も付きます。

## 気を付けること

- 公開した版は、同じ番号で出し直せない。間違えたら次の番号で出す
- `@najimu/ui` の peer は、`pack.ts` が手元の版に `^` を付けて書く。試しの版（番号に `-` が付く）に上げたときだけ、版が混ざって `@najimu/core` が 2 つ入らないよう、ぴったりの版になる。そのときは文書の入れ方（`docs/start.md`、`docs/editor.md`、`packages/meguri/README.md`）にも版を書く。書き忘れは `tests/versions.test.ts` が見つける

## 元にした資料

- [npm: Staged publishing](https://docs.npmjs.com/staged-publishing)
- [npm: Trusted publishers](https://docs.npmjs.com/trusted-publishers)
- [npm: Creating and viewing access tokens](https://docs.npmjs.com/creating-and-viewing-access-tokens)
