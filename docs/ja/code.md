# コードで図を扱う

エディターを出さずに、コードから図を読む、作る、絵にする方法です。ブラウザーが要ると書いてあるもののほかは、サーバーや、Bun と Node.js のスクリプトでも動きます。

関数は、2 つのパッケージから import できます。

| パッケージ                         | 使うとき                                                                                                       |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `meguri/react`（または `/preact`） | エディターも使うアプリ。このページの関数のほとんどが入っている                                                 |
| `@meguri-dev/core`                 | エディターも React も要らないとき。このページの関数が全部入っている。`bun add @meguri-dev/core@alpha` で入れる |

`buildSite`、`siteFiles`、`siteInOne`、`drawExports`、`drawPptx` と、[エディターの一部](#エディターの一部だけを使う)は、`@meguri-dev/core` だけにあります。

## 図のファイルを読み書きする

- **読む**: `await readDiagram(file)`。文字列か `Blob` を渡します。読めないときの `DiagramError` は、[読めるファイルと、読めないとき](editor.md#読めるファイルと読めないとき)にあります。
- **書く**: `writeDiagram(diagram)` は、開いたときと同じ形式の文字列を返します。`writeDiagram(diagram, 'drawio')` のように、形式も選べます。
- **形式を調べる**: `formatOf(diagram)` が、下の表の名前を返します。
- **ファイルの名前と種類を付ける**: `DIAGRAM_FILES` に、形式ごとの拡張子とファイルの種類が入っています。
- **開くファイルを選んでもらう**: `OPENED_FILES` は、`readDiagram` で開けるファイルの一覧です。`showOpenFilePicker` にそのまま渡せます。

| 形式       | ファイル                                                               |
| ---------- | ---------------------------------------------------------------------- |
| `'json'`   | 専用形式の `.megu`。ほかの形式のファイルを読んだ図も、多くはこれになる |
| `'drawio'` | `.drawio`                                                              |
| `'flow'`   | 画面遷移図の `.flow.json`                                              |
| `'md'`     | Mermaid の図を含む Markdown                                            |
| `'csv'`    | 表の `.csv`                                                            |

## エディターなしで絵にする

| 作るもの              | 関数                                        | ブラウザーの外で                                                                     |
| --------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------ |
| SVG                   | `drawSvg(diagram)`                          | 動く                                                                                 |
| PNG                   | `drawPng(diagram)`                          | [`painter` を渡す](#bun-で-png-を作る)と動く                                         |
| JPEG、WebP            | `drawPicture(diagram, 'jpeg')`、`'webp'`    | 動かない                                                                             |
| 動く GIF              | `drawGif(diagram)`                          | 動かない                                                                             |
| 動画                  | `drawVideo(diagram, 'mp4')`、`'webm'`       | 動かない                                                                             |
| 見るための HTML       | `drawHtml(diagram, { title, lang })`        | 動く                                                                                 |
| React の部品のコード  | `drawReact(diagram, { page, name })`        | 動く                                                                                 |
| 画面の HTML、CSS、JS  | `buildSite(diagram, { page, title, lang })` | 動く                                                                                 |
| 図形に付けた書き出し  | `drawExports(diagram)`                      | PNG には `painter` が要る                                                            |
| PowerPoint の `.pptx` | `drawPptx(diagram)`                         | [画像になるもの](slides.md#powerpoint-のファイルにする)があるときは `painter` が要る |

### SVG と PNG

`drawSvg` は SVG ファイルの文字列を、`drawPng` は PNG ファイル（`Blob`）を返します。

```ts file=picture.ts
import { drawSvg, readDiagram } from 'meguri/react';

const drawing = await readDiagram(Bun.file('plan.megu'));
await Bun.write('plan.svg', drawSvg(drawing, { page: 0, margin: 20 }));
```

どちらにも、次の設定を渡せます。`scale` は `drawPng` だけのものです。

| 設定      | 決めること                                                                                                        |
| --------- | ----------------------------------------------------------------------------------------------------------------- |
| `page`    | 何ページ目か。0 から数える。省くと最初のページ                                                                    |
| `only`    | 描くものの id の一覧。その中身も描く                                                                              |
| `area`    | ページのどこを写すか（`{ x, y, width, height }`）。何枚かの枠をそろえたいときに使う                               |
| `margin`  | まわりの余白。省くと 10、スライドでは 0                                                                           |
| `grid`    | `true` で、ページの格子も描く                                                                                     |
| `embed`   | `true` で、図のデータも入れる。`.drawio.svg` や `.drawio.png` として、あとで編集できる。`only` を渡しても全部入る |
| `theme`   | `'dark'` で、暗いページに載せる色にする                                                                           |
| `time`    | [動き](looks.md#図形の動き)が始まってから、そのミリ秒だけたったときの絵にする                                     |
| `scale`   | 図の 1 ピクセルを何ピクセルで描くか。省くと 2                                                                     |
| `measure` | 文字の幅を測る関数。ブラウザーの外では幅が見積もりになるので、正確に測りたいときに渡す                            |

`drawSvg` の `theme` では、開いた所に合わせることもできます。

- **`'auto'`**: SVG をページの HTML に直接入れるときに、そのページのテーマに合わせます。
- **`'reader'`**: ファイルとして渡すときに、開いた人の画面に合わせます。

### Bun で PNG を作る

ブラウザーの無い所では、[resvg](https://github.com/thx/resvg-js) が PNG を描きます。`bun add @resvg/resvg-js` で入れて、`painter` として渡します。Node.js でも動きます。

```ts file=pictureInBun.ts
import { drawPng, readDiagram } from 'meguri/react';
import { resvg } from 'meguri/resvg';

const drawing = await readDiagram(Bun.file('plan.megu'));
const painter = await resvg();
await Bun.write('plan.png', await drawPng(drawing, { painter }));
```

- **文字の書体**: そのコンピューターのフォントで描きます。サーバーには日本語のフォントが無いことが多いので、入れておくか、`resvg({ fontFiles: ['NotoSansJP.ttf'] })` のようにファイルを指定してください。
- **描かれないもの**: 色付きの絵文字。
- **行の折り返し**: 文字の幅が見積もりなので、エディターとは違う所で折り返すことがあります。

### そのほかの画像と動画

- **JPEG と WebP**: `quality` に、0 から 1 で画質を渡せます。
- **GIF と動画**: 線が流れ、図形が動きます。
- **作れる動画の種類**: ブラウザーで違います。`await videoKinds()` で分かります。

### HTML と React のコード

- **`drawHtml`**: すべてのページを、1 つの HTML ファイルの文字列にします。図のデータも入ります。入れないときは `embed: false` を渡します。
- **`drawReact`**: 1 ページを、React の部品のコードにします。

### 画面を HTML、CSS、JS にする

`buildSite` は、ページの画面を `html`、`css`、`js`、`pictures`、`fonts` にして返します。空のページや、テーブルだけのページのように、画面にできるものがなければ `undefined` です。

```ts file=site.ts
import { buildSite, siteFiles } from '@meguri-dev/core';
import { readDiagram } from 'meguri/react';

const drawing = await readDiagram(Bun.file('screens.megu'));
const site = await buildSite(drawing, { page: 0, title: 'Sign in', lang: 'en' });
if (site !== undefined)
  await Promise.all(siteFiles(site).map(({ name, file }) => Bun.write(`site/${name}`, file)));
```

- **ファイルに分ける**: `siteFiles(site)` が、`name` と `file` の一覧にします。
- **1 つの HTML にまとめる**: `siteInOne(site)` が、文字列にします。

### 図形の書き出しと PowerPoint

- **`drawExports`**: 図形に付けた書き出しの設定どおりに画像を作り、`name` と `file`（`Blob`）の組を返します。`only` に id を渡すと、その図形の分だけを作ります。
- **`archiveOf(files)`**: `drawExports` や `siteFiles` が返したものを、1 つの ZIP にまとめます。
- **`drawPptx`**: すべてのページを `.pptx` ファイル（`Blob`）にします。`names` で、レイアウトの名前と、空の枠の案内の文字を渡せます。
- **`drawXlsx`**: 文字の表を `.xlsx` ファイル（`Blob`）にします。列の名前は、スクロールしても見えたままです。文字が計算式として扱われることはありません。

### 画像に数式を入れる

`mathjax` が返すものを `formulas` に渡します。[MathJax のインストール](editor.md#mathjax-を渡す)が要ります。数式になるのは、「数式」をオンにしたページだけです。

```ts file=formulas.ts
import { mathjax } from 'meguri/math';
import { drawSvg, type Diagram } from 'meguri/react';

export const withFormulas = async (diagram: Diagram): Promise<string> =>
  drawSvg(diagram, { formulas: await mathjax() });
```

## テキストから図を作るコード

`diagramFromText` は、[Mermaid や SQL などのテキスト](text.md#使えるテキスト)から新しい図を作ります。読み取れないときに投げる `DiagramError` の `line` には、行の番号が入ります。

```ts file=fromText.ts
import { diagramFromText, writeDiagram } from 'meguri/react';

const diagram = diagramFromText('flowchart LR\n  A[Order] --> B{Paid?}');
await Bun.write('order.megu', writeDiagram(diagram));
```

### 図とテキストを合わせ続ける

テキストが 1 つだけの図は、元のテキストに書き戻せます。テキストがほかの所で変わったときは、図をそれに合わせられます。

```ts file=told.ts
import { readDiagram, withTold, writeTold, type Diagram } from 'meguri/react';

export const open = (sql: string): Promise<Diagram> => readDiagram(sql, { name: 'shop.sql' });
/** The text again, after the drawing was changed. */
export const textOf = (diagram: Diagram): string => writeTold(diagram);
/** The drawing again, after the text was changed somewhere else. */
export const follow = (diagram: Diagram, sql: string): Diagram => withTold(diagram, sql);
```

- **`writeTold`**: 元のテキストを返します。図で変えた所だけが変わります。
- **`withTold`**: 図をテキストに合わせます。残っている物の場所と見た目は変わりません。
- **`DiagramError` を投げるとき**: 書ける種類のテキストが、図の中にちょうど 1 つないときです。PlantUML は読み込むだけです。

### 描いた図を Mermaid にする

`writeMermaid(diagram, { page: 0 })` で、ページのテキストを作れます。Mermaid で書けるものがページに 1 つもないときは、`DiagramError` を投げます。

### Markdown と Excel のファイル

- **Markdown として読む**: `readDiagram(text, { name: 'plan.md' })` のように名前を渡します。名前がないときは、中に Mermaid の図があるかどうかで判断します。
- **Markdown に書く**: `writeDiagram(diagram)` が、ファイル全体のテキストを返します。
- **Markdown で読み取れなかった図**: `diagram.markdown.unread` に入ります。
- **Excel のファイルから引き継がなかったもの**: `diagram.unread` に入ります。

## データベースのテーブルを扱うコード

### SQL を書く

`writeSql` は、ページのテーブルを `CREATE TABLE` の文にします。`dialect` は `'postgres'`、`'mysql'`、`'sqlite'` のどれかで、省くと `'postgres'` です。ページにテーブルがなければ `DiagramError` を投げます。

```ts file=sql.ts
import { diagramFromText, writeSql } from 'meguri/react';

const diagram = diagramFromText('CREATE TABLE users (id bigint PRIMARY KEY, mail text NOT NULL)');
await Bun.write('users.sql', writeSql(diagram, { page: 0, dialect: 'mysql' }));
```

### 変えた分だけの SQL を書く

`writeSqlChanges` は、同じ図の 2 つの時点の違いだけを、PostgreSQL のマイグレーションとして書きます。

```ts file=sql-changes.ts
import { writeSqlChanges, type Diagram } from 'meguri/react';

export const migrationOf = (before: Diagram, after: Diagram) => ({
  up: writeSqlChanges(before, after),
  down: writeSqlChanges(after, before),
});
```

- **名前を変えたもの**: テーブルと列を id で見分けるので、改名になります。行は残ります。
- **途中で失敗したとき**: 全体が 1 つのトランザクションに入っているので、元のままになります。
- **データを移す文**: 自分で足す場所に、コメントが入ります。そこでは新しい列がもうあり、古い列もまだあります。古い列の名前は、元のままか、うしろに `__gone` が付きます。
- **キーの名前**: PostgreSQL が付けるものにそろえておいてください。`writeSql` で作ったテーブルは、そうなっています。

### テーブルをデータとして読む

`databaseOf` は、ページのテーブルをデータで返します。テーブルから入力フォームを作るアプリなどに使えます。

```ts file=tables.ts
import { databaseOf, type Diagram } from 'meguri/react';

export const listOf = (diagram: Diagram): string[] =>
  databaseOf(diagram).tables.map(
    ({ name, columns }) => `${name}: ${columns.map((column) => column.name).join(', ')}`,
  );
```

- **テーブル**: `name`、`note`、`columns` があります。
- **テーブルの間のつながり**: どの列がどの列を参照するかが、`references` に入ります。
- **id**: テーブルと列の id は、名前を変えても同じです。

### エディターを開かずにテーブルを変える

`changeTables` は、テーブルを変えた新しい図を返します。アプリの一覧からテーブルを直すときなどに使えます。テーブルと列は `databaseOf` の id で指定します。新しいテーブルは、空いている所に入ります。

```ts file=change-tables.ts
import { changeTables, type Diagram } from 'meguri/react';

export const withTags = (diagram: Diagram): Diagram =>
  changeTables(diagram, (tables) => {
    const tags = tables.addTable();
    tables.changeTable(tags, { name: 'tags' });
    const word = tables.addColumn(tags);
    tables.changeColumn(word, { name: 'word', type: 'text' });
    tables.setKey(word, 'NN', true);
  });
```

## エディターの一部だけを使う

次のものは `@meguri-dev/core` にあり、エディターもフレームワークも要りません。使い方の例は、[パッケージの説明（英語）](https://github.com/aozame-io/meguri/tree/main/packages/core)にあります。

- **`createStage`**: 図を画面に出し、動かしたり拡大したりできるようにする
- **`createExplorer`**: [つながりをたどる](lines.md#つながりをたどる)
- **`createPresenter`**: [ページを発表する](slides.md#ページを発表する)
- **`createPlayer`**: [画面を試す](screens.md)。部品が別のページにあるときは `diagram` も渡す
- **`pointTo`**: [AI に「ここ」と伝える](ai.md#ai-にここと伝える)文を作る
- **`openComments`**: 解決していないコメントを、文の一覧にする

## ファイルの中での名前

`.drawio` ファイルのスタイルに書かれる名前です。ほとんどは draw.io と同じです。

| 何の名前か     | 名前                                                                                                              |
| -------------- | ----------------------------------------------------------------------------------------------------------------- |
| 線の種類       | `edgeStyle=entityRelationEdgeStyle`、`shape=pipe`、`sourcePerimeterSpacing`                                       |
| 線の束         | `ties`、`tieSpacing`                                                                                              |
| 線の交差       | `jumpStyle`、`jumpSize`                                                                                           |
| 図形の形       | `size`、`perimeterSpacing`、`glass`、`double`                                                                     |
| 角の半径       | `absoluteArcSize` と `arcSize`                                                                                    |
| 影             | `shadowColor`、`shadowOpacity`、`shadowOffsetX`、`shadowOffsetY`、`shadowBlur`                                    |
| Web のフォント | `fontSource`                                                                                                      |
| 重ねた塗り     | `meguriPaints`。meguri だけのもので、draw.io では下の塗りだけが見えます。図の値では `look` の `paints` に入ります |
