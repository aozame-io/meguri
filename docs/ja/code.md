# コードで図を扱う

エディターを出さずに、コードから図を読む、作る、絵にする方法です。ブラウザーが要ると書いてあるもののほかは、サーバーでも動きます。

図がどちらの形式かは `formatOf` で分かります（`'json'`、`'drawio'`、`'flow'` のどれか）。`writeDiagram(diagram, 'drawio')` のように、`writeDiagram` の 2 つ目の引数で形式を選べます。`DIAGRAM_FILES` には、形式ごとの拡張子とファイルの種類が入っています。`OPENED_FILES` は `readDiagram` で開けるファイルの種類の一覧で、`showOpenFilePicker` にそのまま渡せます。「ファイル」メニューからはどちらの形式でもダウンロードできます。

## エディターなしで絵にする

`drawSvg` はページを SVG ファイルの文字列にします。サーバーでも動きます。サーバーには文字の幅を測るフォントがないので、幅は見積もりになります。自分の関数で測るときは `measure` に渡します。

```ts file=picture.ts
import { drawSvg, readDiagram } from 'meguri/react';

const drawing = await readDiagram(Bun.file('plan.megu'));
await Bun.write('plan.svg', drawSvg(drawing, { page: 0, margin: 20 }));
```

`drawPng` はページを PNG ファイル（`Blob`）にします。図の 1 ピクセルを 2 ピクセルで描き、倍率は `scale` で変えられます。ブラウザーでは、ほかに何も要りません。`drawSvg` と `drawPng` に `embed: true` を渡すと、画像に図のデータも入り、`.drawio.svg` や `.drawio.png` として使えます。`only` に id を渡すと、それとその中身だけを描きます。`embed` と一緒に使っても、図のデータは全部入ります。

`drawSvg` と `drawPng` に `time` を渡すと、[動き](looks.md#図形の動き)が始まってからそのミリ秒だけたったときの絵になります。`area`（`{ x, y, width, height }`）では、ページのどこを写すかを決められます。何枚か作って、枠をそろえたいときに使います。

`drawPicture(diagram, 'jpeg')` と `drawPicture(diagram, 'webp')` は、ほかの種類の画像を作ります。`quality` に 0 から 1 で画質を渡せます。`drawGif(diagram)` は、線が流れ、図形が動く GIF を作ります。`drawVideo(diagram, 'mp4')` は、同じものを動画にします（`'webm'` も）。作れる種類は `await videoKinds()` で分かります。これらにはブラウザーが要ります。`drawHtml(diagram, { title, lang })` は、すべてのページを HTML ファイルの文字列にし、どこでも動きます。`embed: false` を渡さなければ、図のデータも入ります。`drawReact(diagram, { page, name })` は、ページを React の部品のコードにします。どれも `grid: true` を渡すと、ページの格子も描きます。

`await buildSite(diagram, { page, title, lang })` は、ページの画面を `html`、`css`、`js`、`pictures` にして返します。画面のないページでは `undefined` です。`siteFiles(site)` はそれをファイルの一覧にするので、`archiveOf` に渡すか、並べて書き込んでください。`siteInOne(site)` は 1 つの HTML の文字列にします。

`drawExports(diagram)` は、図形に付けた書き出しの設定どおりに画像を作り、`name` と `file`（`Blob`）の組を返します。`archiveOf(files)` でそれを ZIP にまとめられます。`only` に id を渡すと、その図形の分だけを作ります。PNG を作るには、ここでもブラウザーか `painter` が要ります。

`drawPptx(diagram)` は、すべてのページを PowerPoint の `.pptx` ファイル（`Blob`）にします。一部のものは[画像になる](slides.md#powerpoint-のファイルにする)ので、それらがある図ではブラウザーか `painter` が要ります。`names` で、レイアウトの名前と空の枠の案内の文字を渡せます。

### Bun で PNG を作る

ブラウザーの無い所では、[resvg](https://github.com/thx/resvg-js) が PNG を描きます。`bun add @resvg/resvg-js` で入れて、`drawPng` か `drawExports` に `painter` として渡します。Node.js でも動きます。

```ts file=pictureInBun.ts
import { drawPng, readDiagram } from 'meguri/react';
import { resvg } from 'meguri/resvg';

const drawing = await readDiagram(Bun.file('plan.megu'));
const painter = await resvg();
await Bun.write('plan.png', await drawPng(drawing, { painter }));
```

文字は、そのコンピューターのフォントで描きます。サーバーには日本語のフォントが無いことが多いので、入れておくか、`resvg({ fontFiles: ['NotoSansJP.ttf'] })` のようにファイルを指定してください。色付きの絵文字は描かれません。文字の幅は `drawSvg` と同じく見積もりなので、エディターとは違う所で行が折り返すことがあります。

## テキストから図を作るコード

コードでは `diagramFromText` で新しい図を作れます。サーバーでも動きます。読み取れないときに投げる `DiagramError` の `line` には、行の番号が入ります。

```tsx nocheck
import { diagramFromText, drawSvg } from 'meguri/react';

const diagram = diagramFromText('flowchart LR\n  A[Order] --> B{Paid?}');
const svg = drawSvg(diagram);
```

コードからは、テキストが 1 つだけの図を、そのテキストに書き戻せます。テキストがほかの所で変わったときは、図をそれに合わせられます。

```ts nocheck
import { readDiagram, withTold, writeTold } from 'meguri';

const diagram = await readDiagram(sql, { name: 'shop.sql' });
writeTold(diagram);
withTold(diagram, newSql);
```

`writeTold` は元のテキストを返し、図で変えた所だけが変わります。`withTold` では、残っている物の場所と見た目は変わりません。
書ける種類のテキストが 1 つだけでないときは、どちらも `DiagramError` を投げます。PlantUML は読み込むだけです。

コードでは `writeMermaid(diagram, { page: 0 })` でページのテキストを作れます。Mermaid で書けるものがページに 1 つもないときは、`DiagramError` を投げます。

`readDiagram(text, { name: 'plan.md' })` のように名前を渡すと、Markdown として読みます。名前がないときは、中に Mermaid の図があるかどうかで判断します。`writeDiagram(diagram)` はファイル全体のテキストを返します。

`.ppt`、`.vsd` やパスワード付きのように読めない古い形式のファイルでは、`DiagramError` の `isTooOld` が真になります。Excel のファイルから引き継がなかったものは、図の `unread` に入ります。Markdown のファイルで読み取れなかった図は、`markdown.unread` で分かります。

## データベースのテーブルを扱うコード

コードでは `writeSql` で同じことができます。サーバーでも動き、ページにテーブルがなければ `DiagramError` を投げます。

```ts file=sql.ts
import { diagramFromText, writeSql } from 'meguri/react';

const diagram = diagramFromText('CREATE TABLE users (id bigint PRIMARY KEY, mail text NOT NULL)');
await Bun.write('users.sql', writeSql(diagram, { page: 0, dialect: 'mysql' }));
```

`writeSqlChanges` は、同じ図の 2 つの時点の違いだけを、PostgreSQL のマイグレーションとして書きます。テーブルと列は id で見分けるので、名前を変えたものは改名になり、行は残ります。全体が 1 つのトランザクションに入ります。データを移す文を自分で足す場所には、コメントが入ります。そこでは新しい列がもうあり、古い列もまだあります（名前は元のままか、うしろに `__gone` が付きます）。キーの名前は、`writeSql` で作ったときのように、PostgreSQL が付けるものにそろえておいてください。

```ts file=sql-changes.ts
import { writeSqlChanges, type Diagram } from 'meguri/react';

export const migrationOf = (before: Diagram, after: Diagram) => ({
  up: writeSqlChanges(before, after),
  down: writeSqlChanges(after, before),
});
```

`databaseOf` は、ページのテーブルをデータで返します。テーブルから入力フォームを作るアプリなどに使えます。各テーブルには `name`、`note`、`columns` があり、どの列がどの列を参照するかは `references` に入ります。テーブルと列の id は、名前を変えても同じです。

```ts file=tables.ts
import { databaseOf, type Diagram } from 'meguri/react';

export const listOf = (diagram: Diagram): string[] =>
  databaseOf(diagram).tables.map(
    ({ name, columns }) => `${name}: ${columns.map((column) => column.name).join(', ')}`,
  );
```

### エディターを開かずにテーブルを変える

`changeTables` を使うと、エディターを開かずにテーブルを変えられます。アプリの一覧からテーブルを直すときなどに使えます。新しい図を返し、新しいテーブルは空いている所に入ります。テーブルと列は、`databaseOf` の id で指定します。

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

## 画像に数式を入れる

`drawSvg` に、`mathjax` が返すものを渡します。

```tsx nocheck
import { mathjax } from 'meguri/math';
import { drawSvg } from 'meguri/react';

const svg = drawSvg(diagram, { formulas: await mathjax() });
```

## エディターの一部だけを使う

次のものは `@meguri-dev/core` にあり、エディターもフレームワークも要りません。

- `createExplorer`: [つながりをたどる](lines.md#つながりをたどる)
- `createPresenter`: [ページを発表する](slides.md#ページを発表する)
- `createPlayer`: [画面を試す](screens.md)。部品が別のページにあるときは `diagram` も渡します
- `pointTo`: [AI に「ここ」と伝える](ai.md#ai-にここと伝える)文を作る。`openComments` は、解決していないコメントを一覧にする

## ファイルの中での名前

`.drawio` ファイルのスタイルに書かれる名前です。ほとんどは diagrams.net と同じです。

| 何の名前か     | 名前                                                                                                                   |
| -------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 線の種類       | `edgeStyle=entityRelationEdgeStyle`、`shape=pipe`、`sourcePerimeterSpacing`                                            |
| 線の束         | `ties`、`tieSpacing`                                                                                                   |
| 線の交差       | `jumpStyle`、`jumpSize`                                                                                                |
| 図形の形       | `size`、`perimeterSpacing`、`glass`、`double`                                                                          |
| 角の半径       | `absoluteArcSize` と `arcSize`                                                                                         |
| 影             | `shadowColor`、`shadowOpacity`、`shadowOffsetX`、`shadowOffsetY`、`shadowBlur`                                         |
| Web のフォント | `fontSource`                                                                                                           |
| 重ねた塗り     | `meguriPaints`。meguri だけのもので、diagrams.net では下の塗りだけが見えます。図の値では `look` の `paints` に入ります |
