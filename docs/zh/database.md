# 数据库设计

把数据库的表画成图，读写 SQL 和 Drizzle。DynamoDB 和 MongoDB 则从“要读取什么”开始设计。

已有 SQL 时，可以[从文本生成图](text.md)，也可以在图旁边直接修改 SQL。

## 数据库表

从图形列表的“实体与联系（ER 图）”中放置“数据库表”。它是每列占一行的表。

### 修改列

选中表后，格式面板会显示它的名称、说明和各列。在面板中或图上点按某一列，可以更改它的名称、类型、默认值、说明、键和必填。移动和删除也在这里。

- **引用其他表**：在“引用”中选择。该列成为外键，类型与被引用的键一致，并连上一条线。
- **添加用来引用的列**：点按“添加引用列”。引用 `users` 时会添加 `user_id`。
- **指定被引用的行删除时的处理**：在“删除被引用的行时”中选择（`ON DELETE`）。
- **指定线的含义**：点按两张表之间的线，可以选择一对多还是一对一、是否必填等。

也可以在图上直接书写行中的文字。写法请看[细节](#行的写法)。

### 查找与检查

没有选中任何内容时，格式面板的“此页面的表”会按名称列出所有表。点按即可修改。

其下的“检查表”会列出可能需要确认的地方：没有主键的表、没有连线的外键、类型与所引用的列不同的列等。点按即可转到该处。

### 导出为 SQL 或 Drizzle

“文件”菜单中的“导出表（SQL、Drizzle）…”可以生成 PostgreSQL、MySQL 或 SQLite 的 SQL，或 Drizzle 的 schema。如需列出各表各列的文档，请[用图生成文档](documents.md#用图生成文档)。

### 把自由绘制的图形转为表

可以先自由绘制，之后再转为表。

1. 在方框的第一行写表名，从第二行起每行写一列，例如 `id bigint`、`mail (UK)` 或 `name`。
2. 选中方框，在格式面板或图的菜单中点按“转为数据库表”。可以一次转换多个。

方框之间的线会成为关系：起点的一行可以对应终点的任意多行。也可以在线上写 `1:N`、`N:1`、`1:1` 或 `N:M`，或之后用“反转引用方向”反过来。

点按“恢复为自由图形”，即可变回原来的图形和线。期间修改的内容会保留，保存并重新打开后仍可恢复。

## DynamoDB 设计

DynamoDB 没有连接查询，只能通过键查找。因此设计从“要读取什么”开始，而不是从表开始。[模板](shapes.md#模板)中的“DynamoDB 设计”有三种卡片：

- **访问模式**：要读取什么，以及那时已知什么
- **表**：键和索引（GSI 与 LSI）
- **项目种类**：表中存放的内容，以及键由什么组成

填写卡片后，每个访问模式都会有一条线，指向能够回答它的键或索引。线上的文字是要使用的操作。

- **普通的线**：可以用 `GetItem` 或 `Query` 读取。
- **橙色的线**：有额外开销，读取后还要过滤、重新排序或再读一次。
- **红色的线**：`Scan`。没有可用的键或索引，需要读取整个表。

没有选中任何内容时，格式面板会列出每个访问模式的读取方式，以及可能有问题的地方：请求集中在一个分区、两种项目的键相同，或文本键中含有数字而使 10 排在 9 之前。选中一行时，会显示键的条件和用来修改该行的输入框。

### 用 `.dynamo` 文本书写

设计也可以写成文本，放入“从文本生成图”，或作为以 `.dynamo` 结尾的文件打开。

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

### 与 AWS 交换

- **导出**：在“文件”菜单的“导出 DynamoDB 设计…”中，选择 CloudFormation（JSON）、`aws dynamodb create-table` 的输入，或包含访问模式的 Markdown 文档。不会向 AWS 发送任何内容。
- **读取**：打开 CloudFormation 模板或 `aws dynamodb describe-table` 的结果，会得到设计。其中没有访问模式和项目，需要自己补充。

## MongoDB 设计

MongoDB 的设计同样从“要读取什么”开始。[模板](shapes.md#模板)中的“MongoDB 设计”有两种卡片：

- **访问模式**：要读取什么
- **集合**：字段、引用和索引

填写卡片后，每个访问模式都会有一条线，指向能够回答它的索引。线上的文字与 MongoDB 的 `explain()` 相同。

- **蓝色**：用索引（`IXSCAN`）或 `_id` 读取。
- **橙色**：有额外开销。`+ filter` 表示检查的数据比返回的多，`+ sort` 表示在内存中排序。
- **红色**：`COLLSCAN`。没有可用的索引，需要读取整个集合。
- **灰色**：表示字段引用哪个集合。

没有选中任何内容时，格式面板会列出每个访问模式的读取方式，以及可能有问题的地方：被其他索引取代的索引、含有两个数组的索引，或必须读取整个集合的 `$lookup`。

::: tip 索引中字段的顺序
先写已知的字段，再写决定顺序的字段，最后写范围。
:::

### 用 `.mongo` 文本书写

放入“从文本生成图”，或作为以 `.mongo` 结尾的文件打开。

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

### 与数据库交换

“文件”菜单中的“导出 MongoDB 设计…”可以生成 `mongosh` 脚本，或 Markdown 文档。脚本会创建带有字段类型（`$jsonSchema`）和索引的集合。

::: warning 请先在数据库的副本上尝试脚本
meguri 不会连接数据库，脚本需要自己运行。运行之后，MongoDB 会拒绝不符合类型的文档。
:::

反过来，打开 `mongodump` 的 `.metadata.json` 会得到设计。在 `mongosh` 中运行下面的代码，其结果也可以打开：

```js nocheck
EJSON.stringify(
  db
    .getCollectionInfos({ type: 'collection' })
    .map((one) => ({ ...one, indexes: db.getCollection(one.name).getIndexes() })),
);
```

其中没有引用和访问模式，需要自己补充。

## 细节

### 行的写法

表中的行是以下格式的文字。在面板中更改时，改变的就是这段文字。

```text
FK, NN  user_id: bigint = 0  (who ordered)
```

- 名称前面是键：`PK` 表示主键，`FK` 表示外键，`NN` 表示必填（`NOT NULL`），`UK` 表示唯一，`IX` 表示索引。
- 组合起来才唯一的列，或属于同一索引的列，使用相同的编号，例如 `UK1`、`IX1`。顺序与行的顺序不同时，用第二个编号表示，例如 `IX1.2`。
- 表名后面也可以在括号中写说明。

### SQL 与 Drizzle

- `CHECK`、视图、触发器，以及带有条件、表达式、降序等的索引不会放入图中。会有一个窗口说明哪些内容没有放入以及各有多少。如果文本中没有 `REFERENCES` 所指的表，也会告知该表的名称。
- `ENGINE` 等存储设置和 `INSERT` 的数据行会直接省略，不作提示。
- 导出时，某个数据库没有的类型会换成它在那里的名称。索引会重新命名。
- Drizzle 的 schema 在 0.45 和 1.0 版本中都能使用。两个版本中 `relations` 的写法不同，因此不会导出。Drizzle 没有对应函数的类型会写成 `customType`；对于 SQLite，类型会变成 Drizzle 在那里提供的五种之一。

### 自由绘制的图形

- 方框上纵向排列的文字也会作为列读取。名为 `id` 的列会成为主键，只有名称的方框会得到一个 `id` 列。
- 只选中线并点按“转为表的关系”时，两端的方框也会成为表。
- 用来引用的列会自动添加。如果其中一个表已有这样的列（例如对应 `users` 的 `user_id`），则由该表引用。
- 便签图形以及里面有其他方框的方框会保持原样。

不使用编辑器而直接编写 `.megu` 文件时（例如由 AI 编写），只需写上 `means`，`readDiagram` 就会把它变成表或关系。保存原来形状的 `was` 不需要写。在 `.drawio` 文件中，在样式里写 `meguriMeans=table` 效果相同。

```json
{ "kind": "shape", "id": "users", "parent": "layer", "shape": "rectangle", "box": [0, 0, 160, 80],
  "text": "users\nid bigint\nmail text", "means": { "as": "table" } },
{ "kind": "line", "id": "has", "parent": "layer", "from": { "thing": "users" }, "to": { "thing": "orders" },
  "means": { "as": "relation" } }
```

### DynamoDB 与 MongoDB

- DynamoDB 的文件只能读取 JSON，不能读取 YAML。模板中只读取表，由 `!Sub` 等函数生成的名称不会读入。
- MongoDB 的验证规则中只读取类型。没有验证规则的集合只有 `_id` 和索引。
- `text` 和 `2dsphere` 索引可以绘制和导出，但访问模式不会连到它们。
- 线表示的是键或索引能否回答，不考虑数据量、读写次数和费用。MongoDB 选择索引时也会考虑数据量，所以有了数据库之后请用 `explain()` 确认。
