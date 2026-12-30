# データベースの設計

データベースのテーブルを図にして、SQL や Drizzle を読み書きできます。DynamoDB と MongoDB の設計もできます。図の横で SQL を直す方法は、[テキストから図を作る](text.md)にあります。

## データベースのテーブル

図形の一覧の「実体と関連（ER 図）」にある「データベースのテーブル」は、列を 1 行ずつ並べた表です。SQL や ER 図の[テキストから作った](text.md)テーブルも同じものです。

テーブルを選ぶと、書式パネルに名前、説明、列の一覧が出ます。一覧か図の上で列を押すと、名前、型、初期値、説明を変えたり、キーや必須にしたり、動かしたり消したりできます。「参照先」を選ぶと外部キーになり、参照先のキーと同じ型になって、線がつながります。「参照先を消したとき」は、そのキーの `ON DELETE` です。「参照する列を追加」は、列もいっしょに作ります。`users` なら `user_id` ができます。

パネルで変わるのは行の文字だけです。図の上で、次の形で直接書いても同じです。

```text
FK, NN  user_id: bigint = 0  (who ordered)
```

名前の前にはキーを書きます。`PK` は主キー、`FK` は外部キー、`NN` は必須（`NOT NULL`）、`UK` は重複なし、`IX` は索引です。組み合わせで重複しない列や、1 つの索引に入る列には、`UK1`、`IX1` のように同じ番号を付けます。順番が行の並びと違うときは、`IX1.2` のように 2 つめの番号で表します。テーブルの名前の後ろにも、かっこで説明を書けます。

何も選んでいないとき、書式パネルの「このページのテーブル」に、すべてのテーブルが名前の順に並びます。図の中を探さなくても、押せばそのテーブルを直せます。その下の「テーブルの点検」には、確かめたほうがよい所が出ます。主キーのないテーブル、線のない外部キー、参照先と型の違う列などです。押すと、そこへ移ります。

「ファイル」メニューの「テーブルを書き出す（SQL、Drizzle）…」では、ページのテーブルを PostgreSQL、MySQL、SQLite 向けの SQL か Drizzle のスキーマにできます。列の一覧を載せた定義書は、[図から文書を作る](documents.md#図から文書を作る)で作れます。そのデータベースにない型は、そこでの呼び名に変わります。索引の名前は付け直されます。

Drizzle のスキーマは、バージョン 0.45 と 1.0 のどちらでも使えます。`relations` は 2 つのバージョンで書き方が違うので、書き出しません。Drizzle に関数がない型は `customType` になります。SQLite 向けでは、型が Drizzle にある 5 つのどれかになります。

データベースのすべてが図に入るわけではありません。`CHECK`、ビュー、トリガーや、列のほかに条件、式、逆順などがある索引を含む SQL や Drizzle のスキーマを入れると、図に入らなかったものと件数を窓で知らせます。`REFERENCES` の先のテーブルがテキストに無いときは、その名前を知らせます。テキストの欄の下にも出ます。`ENGINE` のような保存のしかたの設定と、`INSERT` の行は、知らせずに省きます。

### 自由に描いた図形をテーブルにする

先に自由に描いて、意味はあとから付けられます。四角の 1 行目にテーブルの名前、2 行目からに列を 1 つずつ書きます。列は `id bigint`、`mail (UK)`、名前だけの `name` のように書けます。四角を選び、書式パネルか図のメニューの「テーブルにする」を押すと、テーブルになります。四角の上に縦に並べた文字も読み取ります。`id` という列は主キーになります。名前だけの四角には、`id` の列が付きます。

- 四角の間の線は、リレーションになります。線だけを選んで「リレーションにする」を押すと、両端の四角もテーブルになります。
- 線の終点のテーブルが、始点のテーブルを参照します。始点の 1 件に、終点の何件でもつながる形です。参照する列も付きます。`users` に対する `user_id` のような列がすでにあれば、その列のあるテーブルが参照する側になります。線に `1:N`、`N:1`、`1:1`、`N:M` と書いておくこともできます。逆にしたいときは「参照の向きを逆にする」を押します。
- まとめて選んで、一度に変えられます。付箋の図形と、中に別の四角がある四角は、そのまま残ります。
- テーブルになっても自由に動かせます。ほかの図形と同じページに混ぜて置けます。

「自由な図形に戻す」を押すと、元の図形と線に戻ります。テーブルのあいだに変えた内容は残ります。元の形はファイルにも入るので、保存して開き直したあとでも戻せます。

AI のように、エディターを使わずに `.megu` ファイルを書くときは、`means` を書くだけで済みます。`readDiagram` が、テーブルやリレーションにします。

```json
{ "kind": "shape", "id": "users", "parent": "layer", "shape": "rectangle", "box": [0, 0, 160, 80],
  "text": "users\nid bigint\nmail text", "means": { "as": "table" } },
{ "kind": "line", "id": "has", "parent": "layer", "from": { "thing": "users" }, "to": { "thing": "orders" },
  "means": { "as": "relation" } }
```

元の形を入れる `was` は書きません。`.drawio` ファイルでは、スタイルに `meguriMeans=table` と書くと同じ意味になります。

テーブルの間の線を押すと、その線の意味もパネルで決められます。どの列がどのテーブルを参照するか、1 対多か 1 対 1 か、必須か、参照先を消したときにどうするかです。

## DynamoDB の設計

DynamoDB には結合がなく、キーでしか探せません。そのため設計は、テーブルからではなく「何を読みたいか」から始めます。[ひな形](shapes.md#ひな形)の「DynamoDB の設計」には、3 種類のカードがあります。

- **アクセスパターン**: 何を読みたいか、そのとき何が分かっているか
- **テーブル**: キーと索引（GSI と LSI）
- **項目の種類**: テーブルに入るものと、そのキーの作り方

アクセスパターンごとに、答えられるキーか索引へ線が出ます。線はカードの内容から作られ、書き換えるとつなぎ直されます。線の文字は、使う操作（`GetItem` か `Query`）です。オレンジの線は、読んだあとに絞り込む、並べ直す、もう一度読むなど、余分な手間がかかります。赤い線は `Scan` です。使えるキーも索引もなく、テーブル全体を読むことになります。

何も選んでいないとき、書式パネルには、アクセスパターンごとの読み方と、確かめたほうがよい所が並びます。1 つのパーティションにアクセスが集まる、2 種類の項目のキーが同じになる、文字のキーに数が入っていて 10 が 9 より前に来る、などです。行を選ぶと、キーの条件と、行を書き換える欄が出ます。

設計の内容は、すべてカードの行に書いてあります。そのため、全体をテキストでも書けます。「テキストから図を作る」に入れるか、`.dynamo` で終わるファイルとして開きます。

```text
dynamodb

reads Access patterns
  A customer: Customer by customerId
  Orders of a customer: Order by customerId sorted orderedAt desc
  Orders to send: Order by status sorted orderedAt

table Shop
  key: PK, SK
  GSI1: status, orderedAt (INCLUDE total)

item Customer
  PK = CUSTOMER#{customerId}
  SK = PROFILE
  name: S

item Order
  PK = CUSTOMER#{customerId}
  SK = ORDER#{orderedAt}#{orderId}
  status: S
  orderedAt: S
  total: N
```

| 行                                   | 意味                                                                               |
| ------------------------------------ | ---------------------------------------------------------------------------------- |
| `Order by customerId, orderedAt..`   | 顧客と、時刻の範囲（`..`）で注文を探す                                             |
| `Customer + Order by customerId`     | 何種類かの項目をまとめて読む                                                       |
| `sorted orderedAt desc`              | ほしい並び順                                                                       |
| `key: PK, SK`                        | テーブルのパーティションキーとソートキー。数なら `SK: N` と書く                    |
| `GSI1: status, orderedAt`            | GSI。1 つのキーに属性がいくつもあるときは `GSI1: shop + status, at` のようにつなぐ |
| `local LSI1: PK, total`              | LSI                                                                                |
| `(KEYS_ONLY)`、`(INCLUDE total)`     | 索引に入れる属性。書かなければ全部                                                 |
| `SK = ORDER#{orderedAt}`、`total: N` | ほかの値から作る属性と、型の付いた属性                                             |

テーブルがいくつもあるときは、`item Order in Shop` のように、項目の名前の後ろにテーブルを書きます。

「ファイル」メニューの「DynamoDB の設計を書き出す…」では、テーブルとキー、索引を、CloudFormation（JSON）か、`aws dynamodb create-table` に渡す JSON にできます。アクセスパターンも載せた Markdown の設計書も選べます。AWS には何も送りません。逆に、CloudFormation のテンプレートや `aws dynamodb describe-table` の結果を開くと、設計になります。これらのファイルにはアクセスパターンと項目の情報がないので、自分で足してください。

- 読めるのは JSON だけで、YAML は読めません。テンプレートからはテーブルだけを取り込みます。`!Sub` などの関数で作る名前は入りません。
- 読み書きの回数や、データの大きさは見ていません。線が表すのは「そのキーで答えられるか」で、料金ではありません。

## MongoDB の設計

MongoDB の設計も「何を読みたいか」から始めます。[ひな形](shapes.md#ひな形)の「MongoDB の設計」には、2 種類のカードがあります。アクセスパターンと、コレクションです。コレクションのカードには、項目、参照、索引を書きます。

アクセスパターンごとに、答えられる索引へ線が出ます。線の文字は、MongoDB の `explain()` で出る言葉と同じです。

- **青**: 索引で読める（`IXSCAN`）か、`_id` で読める
- **オレンジ**: 余分な手間がかかる。`+ filter` は返すより多くのデータを調べ、`+ sort` は見つけたものをメモリーで並べ替える
- **赤**: `COLLSCAN`。使える索引がなく、コレクション全体を読む

灰色の線は、項目がどのコレクションを参照しているかを表します。何も選んでいないとき、書式パネルには、アクセスパターンごとの読み方と、確かめたほうがよい所が並びます。ほかの索引で足りる索引、配列が 2 つ入った索引、全体を読まないとたどれない `$lookup` などです。

索引では、項目を書く順番が大事です。値が決まっている項目、並び順の項目、範囲の項目の順に書きます。

設計はテキストでも書けます。「テキストから図を作る」に入れるか、`.mongo` で終わるファイルとして開きます。

```text
mongodb

reads Access patterns
  A customer by e-mail: customers by email
  Orders of a customer: orders by customerId sorted orderedAt desc
  An order with its customer: orders + customers by _id
  Orders to send: orders by status sorted orderedAt

collection customers
  _id: objectId
  email: string (required)
  index email (unique)

collection orders
  _id: objectId
  customerId: objectId -> customers (required)
  status: string
  orderedAt: date
  lines: object[]
  lines.quantity: int
  index customerId, orderedAt desc
```

| 行                                       | 意味                                                                   |
| ---------------------------------------- | ---------------------------------------------------------------------- |
| `orders by customerId, orderedAt..`      | 顧客と、時刻の範囲（`..`）で注文を探す                                 |
| `sorted status, orderedAt desc`          | ほしい並び順                                                           |
| `orders + customers by _id`              | 注文を探し、その顧客を `$lookup` でつなげる                            |
| `email: string (required)`               | 項目と型。`string \| null` なら空でもよい                              |
| `lines: object[]`、`lines.quantity: int` | 配列と、その中の項目                                                   |
| `customerId: objectId -> customers`      | 顧客の `_id` が入る                                                    |
| `index customerId, orderedAt desc`       | 索引。項目には `hashed`、`text`、`2dsphere` も付けられる               |
| `(unique)`、`(sparse)`、`(expires 3600)` | 索引の最後に書く。`expires` は、日付から数えた秒数でドキュメントを消す |
| `(partial)`                              | 一部のドキュメントだけの索引。アクセスパターンの答えには使わない       |

「ファイル」メニューの「MongoDB の設計を書き出す…」では、`mongosh` のスクリプトか、Markdown の設計書にできます。スクリプトは、項目の型（`$jsonSchema`）と索引を付けてコレクションを作ります。meguri はデータベースにつながらないので、自分で実行してください。実行したあとは、型に合わないドキュメントを MongoDB が断ります。もうデータがあるときは、先に写しで試してください。

逆に、`mongodump` の `.metadata.json` を開くと、設計になります。`mongosh` で次を実行した結果も開けます。

```js nocheck
EJSON.stringify(
  db
    .getCollectionInfos({ type: 'collection' })
    .map((one) => ({ ...one, indexes: db.getCollection(one.name).getIndexes() })),
);
```

- 検証の設定から読むのは、型だけです。参照とアクセスパターンはこれらのファイルにないので、自分で足してください。検証の設定がないコレクションは、`_id` と索引だけになります。
- データの量や、読む回数は見ていません。MongoDB はそれも考えて索引を選ぶので、データベースができたら `explain()` で確かめてください。
- `text` と `2dsphere` の索引は、描くことと書き出すことはできますが、アクセスパターンの線はつながりません。
