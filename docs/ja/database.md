# データベースの設計

データベースのテーブルを図にして、SQL や Drizzle を読み書きできます。DynamoDB と MongoDB は、何を読みたいかから設計します。

すでに SQL があるときは、[テキストから図を作る](text.md)で図にできます。図の横で、SQL を直すこともできます。

## データベースのテーブル

図形の一覧の「実体と関連（ER 図）」から「データベースのテーブル」を置きます。列が 1 行ずつ並んだ表です。

### 列を直す

テーブルを選ぶと、書式のパネルに名前、説明、列の一覧が出ます。一覧か図の上で列を押すと、名前、型、初期値、説明、キー、必須を変えられます。動かす、消すのもここです。

- **ほかのテーブルを参照する**: 「参照先」を選びます。外部キーになり、型がそろって、線がつながります。
- **参照する列を新しく足す**: 「参照する列を追加」を押します。`users` なら `user_id` ができます。
- **参照先が消えたときの動きを決める**: 「参照先を消したとき」で選びます（`ON DELETE`）。
- **線の意味を決める**: テーブルの間の線を押すと、1 対多か 1 対 1 か、必須かなどを選べます。

図の上で、行の文字を直接書いても同じです。書き方は、[細かい決まり](#行の書き方)にあります。

### 探す、点検する

何も選んでいないとき、書式のパネルの「このページのテーブル」に、すべてのテーブルが名前の順に並びます。押すと、そのテーブルを直せます。

その下の「テーブルの点検」には、確かめたほうがよい所が出ます。主キーのないテーブル、線のない外部キー、参照先と型の違う列などです。押すと、そこへ移ります。

### SQL や Drizzle にする

「ファイル」メニューの「テーブルを書き出す（SQL、Drizzle）…」で、PostgreSQL、MySQL、SQLite 向けの SQL か Drizzle のスキーマにできます。列の一覧を載せた定義書は、[図から文書を作る](documents.md#図から文書を作る)で作れます。

### 自由に描いた図形をテーブルにする

先に自由に描いて、あとからテーブルにできます。

1. 四角の 1 行目にテーブルの名前、2 行目からに列を 1 つずつ書きます。列は `id bigint`、`mail (UK)`、`name` のように書きます。
2. 四角を選び、書式のパネルか図のメニューの「テーブルにする」を押します。いくつもまとめて変えられます。

四角の間の線は、リレーションになります。線の始点の 1 件に、終点の何件でもつながる形です。線に `1:N`、`N:1`、`1:1`、`N:M` と書いておくこともでき、あとから「参照の向きを逆にする」でも変えられます。

「自由な図形に戻す」を押すと、元の図形と線に戻ります。その間に変えた内容は残り、保存して開き直したあとでも戻せます。

## DynamoDB の設計

DynamoDB には結合がなく、キーでしか探せません。そのため設計は、テーブルからではなく「何を読みたいか」から始めます。[ひな形](shapes.md#ひな形)の「DynamoDB の設計」には、3 種類のカードがあります。

- **アクセスパターン**: 何を読みたいか、そのとき何が分かっているか
- **テーブル**: キーと索引（GSI と LSI）
- **項目の種類**: テーブルに入るものと、そのキーの作り方

カードを書くと、アクセスパターンから、答えられるキーか索引へ線が出ます。線の文字は、使う操作です。

- **普通の線**: `GetItem` か `Query` で読めます。
- **オレンジの線**: 読んだあとに絞り込む、並べ直す、もう一度読むなど、余分な手間がかかります。
- **赤い線**: `Scan` です。使えるキーも索引もなく、テーブル全体を読みます。

何も選んでいないとき、書式のパネルには、アクセスパターンごとの読み方と、確かめたほうがよい所が並びます。1 つのパーティションにアクセスが集まる、2 種類の項目のキーが同じになる、文字のキーに数が入っていて 10 が 9 より前に来る、などです。行を選ぶと、キーの条件と、行を書き換える欄が出ます。

### `.dynamo` のテキストで書く

設計は、テキストでも書けます。「テキストから図を作る」に入れるか、`.dynamo` で終わるファイルとして開きます。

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

### AWS とやり取りする

- **書き出す**: 「ファイル」メニューの「DynamoDB の設計を書き出す…」で、CloudFormation（JSON）、`aws dynamodb create-table` に渡す JSON、アクセスパターンも載せた Markdown の設計書から選びます。AWS には何も送りません。
- **読み込む**: CloudFormation のテンプレートや、`aws dynamodb describe-table` の結果を開くと、設計になります。アクセスパターンと項目の情報は入っていないので、自分で足してください。

## MongoDB の設計

MongoDB の設計も「何を読みたいか」から始めます。[ひな形](shapes.md#ひな形)の「MongoDB の設計」には、2 種類のカードがあります。

- **アクセスパターン**: 何を読みたいか
- **コレクション**: 項目、参照、索引

カードを書くと、アクセスパターンから、答えられる索引へ線が出ます。線の文字は、MongoDB の `explain()` で出る言葉と同じです。

- **青**: 索引で読める（`IXSCAN`）か、`_id` で読めます。
- **オレンジ**: 余分な手間がかかります。`+ filter` は返すより多くのデータを調べ、`+ sort` は見つけたものをメモリーで並べ替えます。
- **赤**: `COLLSCAN` です。使える索引がなく、コレクション全体を読みます。
- **灰色**: 項目が、どのコレクションを参照しているかを表します。

何も選んでいないとき、書式のパネルには、アクセスパターンごとの読み方と、確かめたほうがよい所が並びます。ほかの索引で足りる索引、配列が 2 つ入った索引、全体を読まないとたどれない `$lookup` などです。

::: tip 索引に書く項目の順番
値が決まっている項目、並び順の項目、範囲の項目の順に書きます。
:::

### `.mongo` のテキストで書く

「テキストから図を作る」に入れるか、`.mongo` で終わるファイルとして開きます。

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

### データベースとやり取りする

「ファイル」メニューの「MongoDB の設計を書き出す…」で、`mongosh` のスクリプトか Markdown の設計書にできます。スクリプトは、項目の型（`$jsonSchema`）と索引を付けてコレクションを作ります。

::: warning スクリプトは、先に写しのデータベースで試してください
meguri はデータベースにつながらないので、スクリプトは自分で実行します。実行したあとは、型に合わないドキュメントを MongoDB が断ります。
:::

逆に、`mongodump` の `.metadata.json` を開くと、設計になります。`mongosh` で次を実行した結果も開けます。

```js nocheck
EJSON.stringify(
  db
    .getCollectionInfos({ type: 'collection' })
    .map((one) => ({ ...one, indexes: db.getCollection(one.name).getIndexes() })),
);
```

参照とアクセスパターンは入っていないので、自分で足してください。

## 細かい決まり

### 行の書き方

テーブルの行は、次の形の文字です。パネルで変えると、この文字が変わります。

```text
FK, NN  user_id: bigint = 0  (who ordered)
```

- 名前の前にはキーを書きます。`PK` は主キー、`FK` は外部キー、`NN` は必須（`NOT NULL`）、`UK` は重複なし、`IX` は索引です。
- 組み合わせで重複しない列や、1 つの索引に入る列には、`UK1`、`IX1` のように同じ番号を付けます。順番が行の並びと違うときは、`IX1.2` のように 2 つめの番号で表します。
- テーブルの名前の後ろにも、かっこで説明を書けます。

### SQL と Drizzle

- `CHECK`、ビュー、トリガーと、条件、式、逆順などのある索引は、図に入りません。入らなかったものと件数を窓で知らせます。`REFERENCES` の先のテーブルがテキストに無いときも、その名前を知らせます。
- `ENGINE` のような保存のしかたの設定と、`INSERT` の行は、知らせずに省きます。
- 書き出すとき、そのデータベースにない型は、そこでの呼び名に変わります。索引の名前は付け直されます。
- Drizzle のスキーマは、バージョン 0.45 と 1.0 のどちらでも使えます。`relations` は 2 つのバージョンで書き方が違うので、書き出しません。Drizzle に関数がない型は `customType` になります。SQLite 向けでは、型が Drizzle にある 5 つのどれかになります。

### 自由に描いた図形

- 四角の上に縦に並べた文字も、列として読み取ります。`id` という列は主キーになり、名前だけの四角には `id` の列が付きます。
- 線だけを選んで「リレーションにする」を押すと、両端の四角もテーブルになります。
- 参照する列は自動で付きます。`users` に対する `user_id` のような列がすでにあれば、その列のあるテーブルが参照する側になります。
- 付箋の図形と、中に別の四角がある四角は、そのまま残ります。

AI のように、エディターを使わずに `.megu` ファイルを書くときは、`means` を書くだけで済みます。`readDiagram` が、テーブルやリレーションにします。元の形を入れる `was` は書きません。`.drawio` ファイルでは、スタイルに `meguriMeans=table` と書くと同じ意味になります。

```json
{ "kind": "shape", "id": "users", "parent": "layer", "shape": "rectangle", "box": [0, 0, 160, 80],
  "text": "users\nid bigint\nmail text", "means": { "as": "table" } },
{ "kind": "line", "id": "has", "parent": "layer", "from": { "thing": "users" }, "to": { "thing": "orders" },
  "means": { "as": "relation" } }
```

### DynamoDB と MongoDB

- DynamoDB のファイルは JSON だけを読めます。YAML は読めません。テンプレートからはテーブルだけを取り込み、`!Sub` などの関数で作る名前は入りません。
- MongoDB の検証の設定から読むのは、型だけです。検証の設定がないコレクションは、`_id` と索引だけになります。
- `text` と `2dsphere` の索引は、描くことと書き出すことはできますが、アクセスパターンの線はつながりません。
- 線が表すのは「そのキーや索引で答えられるか」です。データの量、読み書きの回数、料金は見ていません。MongoDB はデータの量も考えて索引を選ぶので、データベースができたら `explain()` で確かめてください。
