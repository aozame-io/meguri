# 数据库设计

把数据库的表画成图，读写 SQL 和 Drizzle，也可以进行 DynamoDB 和 MongoDB 的设计。在图旁边直接修改 SQL 的方法，请看[从文本生成图](text.md)。

## 数据库表

图形列表的“实体与联系（ER 图）”中的“数据库表”是每列占一行的表。由 SQL 或 ER 图的[文本生成](text.md)的表也是同样的表。

选中表后，格式面板会显示它的名称、说明和各列。在面板中或图上点按某一列，可以更改它的名称、类型、默认值和说明，把它设为键或必填，也可以移动或删除它。选择“引用”后，该列成为外键，类型变为与被引用的键相同，并连上一条线。“删除被引用的行时”就是该键的 `ON DELETE`。“添加引用列”会同时添加列：引用 `users` 时会添加 `user_id`。

面板更改的只是行中的文字，所以也可以在图上按以下格式直接书写：

```text
FK, NN  user_id: bigint = 0  (who ordered)
```

名称前面是键：`PK` 表示主键，`FK` 表示外键，`NN` 表示必填（`NOT NULL`），`UK` 表示唯一，`IX` 表示索引。组合起来才唯一的列，或属于同一索引的列，使用相同的编号，例如 `UK1`、`IX1`。顺序与行的顺序不同时，用第二个编号表示，例如 `IX1.2`。表名后面也可以在括号中写说明。

没有选中任何内容时，格式面板的“此页面的表”会按名称列出所有表，不必在图中寻找，点按即可修改。其下的“检查表”会列出可能需要确认的地方：没有主键的表、没有连线的外键、类型与所引用的列不同的列等。点按即可转到该处。

“文件”菜单中的“导出表（SQL、Drizzle）…”可以把页面上的表导出为 PostgreSQL、MySQL 或 SQLite 的 SQL 或 Drizzle 的 schema。如需列出各表各列的文档，请[用图生成文档](documents.md#用图生成文档)。某个数据库没有的类型会换成它在那里的名称。索引会重新命名。

Drizzle 的 schema 在 0.45 和 1.0 版本中都能使用。两个版本中 `relations` 的写法不同，因此不会导出。Drizzle 没有对应函数的类型会写成 `customType`；对于 SQLite，类型会变成 Drizzle 在那里提供的五种之一。

图中不能包含数据库的全部内容。插入的 SQL 中有 `CHECK`、视图、触发器，或除列以外还带有条件、表达式、降序等的索引时（Drizzle 的 schema 也一样），会有一个窗口说明哪些内容没有放入图中以及各有多少；如果文本中没有 `REFERENCES` 所指的表，会告知该表的名称，文本栏下方也会显示。`ENGINE` 等存储设置和 `INSERT` 的数据行会直接省略，不作提示。

### 把自由绘制的图形转为表

可以先自由绘制，之后再赋予含义。在方框的第一行写表名，从第二行起每行写一列，例如 `id bigint`、`mail (UK)`，或只写名称 `name`。选中方框，在格式面板或图的菜单中点按“转为数据库表”。方框上纵向排列的文字也会被读取。名为 `id` 的列会成为主键；只有名称的方框会得到一个 `id` 列。

- 方框之间的线会成为关系。只选中线并点按“转为表的关系”时，两端的方框也会成为表。
- 线终点的表引用起点的表：起点的一行可以对应终点的任意多行，并会添加所需的列。如果其中一个表已有这样的列（例如对应 `users` 的 `user_id`），则由该表引用。也可以在线上写 `1:N`、`N:1`、`1:1` 或 `N:M`。点按“反转引用方向”可以反过来。
- 可以一次选中多个。便签图形以及里面有其他方框的方框会保持原样。
- 成为表之后仍可自由移动，也可以与其他图形放在同一页面上。

点按“恢复为自由图形”，即可变回原来的图形和线，期间修改的内容会保留。原来的形状也保存在文件中，因此保存并重新打开后仍可恢复。

不使用编辑器而直接编写 `.megu` 文件时（例如由 AI 编写），只需写上 `means`，`readDiagram` 就会把它变成表或关系：

```json
{ "kind": "shape", "id": "users", "parent": "layer", "shape": "rectangle", "box": [0, 0, 160, 80],
  "text": "users\nid bigint\nmail text", "means": { "as": "table" } },
{ "kind": "line", "id": "has", "parent": "layer", "from": { "thing": "users" }, "to": { "thing": "orders" },
  "means": { "as": "relation" } }
```

保存原来形状的 `was` 不需要写。在 `.drawio` 文件中，在样式里写 `meguriMeans=table` 效果相同。

点按两张表之间的连线后，面板中也可以设置它的含义：哪一列引用哪张表、一对多还是一对一、是否必填，以及删除被引用的行时怎么办。

## DynamoDB 设计

DynamoDB 没有连接查询，只能通过键查找。因此设计从“要读取什么”开始，而不是从表开始。[模板](shapes.md#模板)中的“DynamoDB 设计”有三种卡片：

- **访问模式**：要读取什么，以及那时已知什么
- **表**：键和索引（GSI 与 LSI）
- **项目种类**：表中存放的内容，以及键由什么组成

每个访问模式都有一条线，指向能够回答它的键或索引。这些线由卡片的内容生成，修改后会随之改变。线上的文字是要使用的操作（`GetItem` 或 `Query`）。橙色的线表示有额外开销：读取后还要过滤、重新排序或再读一次。红色的线是 `Scan`：没有可用的键或索引，需要读取整个表。

没有选中任何内容时，格式面板会列出每个访问模式的读取方式，以及可能有问题的地方：请求集中在一个分区、两种项目的键相同，或文本键中含有数字而使 10 排在 9 之前。选中一行时，会显示键的条件和用来修改该行的输入框。

设计的全部内容都写在卡片的行里，所以也可以用文本来写整个设计。可以放入“从文本生成图”，也可以作为以 `.dynamo` 结尾的文件打开：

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

| 行                                   | 含义                                                            |
| ------------------------------------ | --------------------------------------------------------------- |
| `Order by customerId, orderedAt..`   | 按客户和时间范围（`..`）查找订单                                |
| `Customer + Order by customerId`     | 一次读取多种项目                                                |
| `sorted orderedAt desc`              | 需要的顺序                                                      |
| `key: PK, SK`                        | 表的分区键和排序键。数字写作 `SK: N`                            |
| `GSI1: status, orderedAt`            | GSI。一个键含有多个属性时用 `+` 连接：`GSI1: shop + status, at` |
| `local LSI1: PK, total`              | LSI                                                             |
| `(KEYS_ONLY)`、`(INCLUDE total)`     | 索引包含的属性。不写则包含全部                                  |
| `SK = ORDER#{orderedAt}`、`total: N` | 由其他值组成的属性，以及带类型的属性                            |

有多个表时，在项目名称后写出所在的表：`item Order in Shop`。

“文件”菜单中的“导出 DynamoDB 设计…”可以把表、键和索引写成 CloudFormation（JSON）、`aws dynamodb create-table` 的输入，或包含访问模式的 Markdown 文档。不会向 AWS 发送任何内容。反过来，打开 CloudFormation 模板或 `aws dynamodb describe-table` 的结果，也会得到设计。这些文件中没有访问模式和项目，需要自己补充。

- 只能读取 JSON，不能读取 YAML。模板中只读取表，由 `!Sub` 等函数生成的名称不会读入。
- 不考虑读写次数和数据大小。线表示的是键能否回答，而不是费用。

## MongoDB 设计

MongoDB 的设计同样从“要读取什么”开始。[模板](shapes.md#模板)中的“MongoDB 设计”有两种卡片：访问模式，以及集合。集合的卡片中写字段、引用和索引。

每个访问模式都有一条线，指向能够回答它的索引。线上的文字与 MongoDB 的 `explain()` 相同：

- **蓝色**：用索引（`IXSCAN`）或 `_id` 读取
- **橙色**：有额外开销。`+ filter` 表示检查的数据比返回的多，`+ sort` 表示在内存中排序
- **红色**：`COLLSCAN`。没有可用的索引，需要读取整个集合

灰色的线表示字段引用哪个集合。没有选中任何内容时，格式面板会列出每个访问模式的读取方式，以及可能有问题的地方：被其他索引取代的索引、含有两个数组的索引，或必须读取整个集合的 `$lookup`。

索引中字段的顺序很重要：先写已知的字段，再写决定顺序的字段，最后写范围。

设计也可以写成文本，放入“从文本生成图”，或作为以 `.mongo` 结尾的文件打开：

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

| 行                                       | 含义                                                 |
| ---------------------------------------- | ---------------------------------------------------- |
| `orders by customerId, orderedAt..`      | 按客户和时间范围（`..`）查找订单                     |
| `sorted status, orderedAt desc`          | 需要的顺序                                           |
| `orders + customers by _id`              | 查找订单，并用 `$lookup` 连接其客户                  |
| `email: string (required)`               | 字段及其类型。`string \| null` 可以为空              |
| `lines: object[]`、`lines.quantity: int` | 数组，以及其中的字段                                 |
| `customerId: objectId -> customers`      | 保存客户的 `_id`                                     |
| `index customerId, orderedAt desc`       | 索引。字段还可以用 `hashed`、`text` 或 `2dsphere`    |
| `(unique)`、`(sparse)`、`(expires 3600)` | 写在索引末尾。`expires` 会在日期之后的若干秒删除文档 |
| `(partial)`                              | 只包含部分文档的索引，不用来回答访问模式             |

“文件”菜单中的“导出 MongoDB 设计…”可以生成 `mongosh` 脚本，或 Markdown 文档。脚本会创建带有字段类型（`$jsonSchema`）和索引的集合。meguri 不会连接数据库，请自行运行。运行之后，MongoDB 会拒绝不符合类型的文档，所以已有数据时请先在副本上尝试。

反过来，打开 `mongodump` 的 `.metadata.json` 会得到设计。在 `mongosh` 中运行下面的代码，其结果也可以打开：

```js nocheck
EJSON.stringify(
  db
    .getCollectionInfos({ type: 'collection' })
    .map((one) => ({ ...one, indexes: db.getCollection(one.name).getIndexes() })),
);
```

- 验证规则中只读取类型。这些文件中没有引用和访问模式，需要自己补充。没有验证规则的集合只有 `_id` 和索引。
- 不考虑数据量和读取次数。MongoDB 选择索引时会考虑这些，所以有了数据库之后请用 `explain()` 确认。
- `text` 和 `2dsphere` 索引可以绘制和导出，但访问模式不会连到它们。
