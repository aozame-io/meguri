# Designing a database

Draw the tables of a database, and read and write SQL and Drizzle. A design for DynamoDB or MongoDB begins with what is to be read.

When you have SQL already, make a drawing [from the text](text.md). You can also edit the SQL beside the drawing.

## Tables of a database

Take “Database table” from “Entities and relations” in the list of shapes. It is a table with a row for each column.

### Changing columns

With a table chosen, the format panel has its name, its description and its columns. Press a column there or on the page to change its name, type, default value and description, and to make it a key or required. Move and delete it there too.

- **Refer to another table**: choose it under “Refers to”. The column becomes a foreign key with the type of the key there, and a line leads to it.
- **Add a column that refers**: press “Add a reference to”. For `users` it adds `user_id`.
- **When the other row is deleted**: “When that is deleted” is the `ON DELETE` of the key.
- **What a line means**: press the line between two tables, and choose one to many or one to one, required or not, and more.

You can also write the text of a row on the page. How it is written is under [Fine points](#how-a-row-is-written).

### Finding and checking

With nothing chosen, “Tables of this page” in the format panel lists all tables. Press one to change it.

“Check of the tables” below it says what may not be right yet: a table without a primary key, a foreign key without a line, or one with another type than what it refers to. A press goes there.

### SQL and Drizzle

“Export the tables (SQL, Drizzle)…” in the File menu makes SQL or a schema of Drizzle, for PostgreSQL, MySQL or SQLite. For a text that lists the columns of each table, [make a document](documents.md#documents-of-a-drawing).

### Tables from a free drawing

You can draw first, and make tables of it later.

1. Write the name of the table in a box, and a column in each line below it, such as `id bigint`, `mail (UK)` or only `name`.
2. Choose the box, and press “Make a database table” in the format panel or in the menu of the drawing. It works for several at once.

Lines between the boxes become relations. One row where the line begins has any number of rows where it ends. Write `1:N`, `N:1`, `1:1` or `N:M` on the line to say it yourself, or turn it around later with “Refer the other way”.

“Back to a free drawing” makes them the shapes and lines that they were, with what you have changed since. It works after the file was saved, too.

## Designs for DynamoDB

DynamoDB has no joins, and finds things only by their keys. So a design begins with what is to be read, and not with the tables. “Design for DynamoDB” among the [templates](shapes.md#templates) has three kinds of cards:

- **Access patterns**: what has to be read, and what is known by then
- **The table**, with its key and its indexes (GSI and LSI)
- **The kinds of items** in the table, with what their keys are made of

As you write the cards, a line leads from each access pattern to the key or the index that answers it. What stands on it is the call:

- **A plain line**: it is read with `GetItem` or `Query`.
- **An orange line** costs more than it has to, because something is filtered, sorted afterwards or read once more.
- **A red line** is a `Scan`: no key and no index answers it, so the whole table is read.

With nothing chosen, the format panel lists how each access pattern is read, and what may not be right yet: a partition that takes all requests, two kinds of items with the same key, or a number in a text key, where 10 comes before 9. With a row chosen, it has the condition for the keys, and a field to write in the row.

### Written as a `.dynamo` text

You can write a design as a text too, in “Insert from text” or in a file that ends in `.dynamo`:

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

| Row                                  | What it says                                                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------------ |
| `Order by customerId, orderedAt..`   | Find orders by a customer, and by a time in a range (`..`)                                 |
| `Customer + Order by customerId`     | Read several kinds of items at once                                                        |
| `sorted orderedAt desc`              | The order they have to come in                                                             |
| `key: PK, SK`                        | The partition key and the sort key of the table. `SK: N` is a number                       |
| `GSI1: status, orderedAt`            | A global index. Several attributes in one key are joined by `+`: `GSI1: shop + status, at` |
| `local LSI1: PK, total`              | A local index                                                                              |
| `(KEYS_ONLY)`, `(INCLUDE total)`     | What the index has of the items. All of it when nothing is said                            |
| `SK = ORDER#{orderedAt}`, `total: N` | An attribute that is made of others, and one with its type                                 |

With several tables, the title of an item says which one it is in: `item Order in Shop`.

### To and from AWS

- **Export**: “Export the DynamoDB design…” in the File menu makes CloudFormation (JSON), the input of `aws dynamodb create-table`, or a document in Markdown with the access patterns. Nothing is sent to AWS.
- **Open**: a CloudFormation template or the output of `aws dynamodb describe-table` becomes a design. These files know nothing of access patterns and items, so you add those yourself.

## Designs for MongoDB

A design for MongoDB begins with what is to be read as well. “Design for MongoDB” among the [templates](shapes.md#templates) has two kinds of cards:

- **Access patterns**: what has to be read
- **Collections**, with their fields, references and indexes

As you write the cards, a line leads from each access pattern to the index that answers it. It says what `explain()` of MongoDB would say:

- **Blue**: it is read with an index (`IXSCAN`), or by `_id`.
- **Orange**: more work than it has to be. With `+ filter`, more is looked at than is given back. With `+ sort`, what is found is sorted in memory.
- **Red**: `COLLSCAN`. No index answers it, so the whole collection is read.
- **Grey**: which collection a field refers to.

With nothing chosen, the format panel lists how each access pattern is read, and what may not be right yet: an index that another one makes needless, an index over two lists, or a `$lookup` that has to read everything.

::: tip The order of the fields in an index
Put those first that are known, then those that say the order, and then the ranges.
:::

### Written as a `.mongo` text

Write it in “Insert from text”, or in a file that ends in `.mongo`:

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

| Row                                      | What it says                                                                        |
| ---------------------------------------- | ----------------------------------------------------------------------------------- |
| `orders by customerId, orderedAt..`      | Find orders by a customer, and by a time in a range (`..`)                          |
| `sorted status, orderedAt desc`          | The order they have to come in                                                      |
| `orders + customers by _id`              | Find an order, and join its customer with `$lookup`                                 |
| `email: string (required)`               | A field with its type. `string \| null` can be empty                                |
| `lines: object[]`, `lines.quantity: int` | A list, and a field of what lies in it                                              |
| `customerId: objectId -> customers`      | It holds the `_id` of a customer                                                    |
| `index customerId, orderedAt desc`       | An index. A field can also be `hashed`, `text` or `2dsphere`                        |
| `(unique)`, `(sparse)`, `(expires 3600)` | At the end of an index. `expires` removes a document so many seconds after its date |
| `(partial)`                              | The index has only some documents. No access pattern is planned with it             |

### To and from a database

“Export the MongoDB design…” in the File menu makes a script for `mongosh`, or a document in Markdown. The script makes the collections with the types of their fields (`$jsonSchema`) and their indexes.

::: warning Try the script on a copy of the database first
meguri does not connect to a database, so you run the script yourself. MongoDB then refuses documents that do not fit to the types.
:::

The other way, a `.metadata.json` of `mongodump` becomes a design when you open it. So does what this prints in `mongosh`:

```js nocheck
EJSON.stringify(
  db
    .getCollectionInfos({ type: 'collection' })
    .map((one) => ({ ...one, indexes: db.getCollection(one.name).getIndexes() })),
);
```

References and access patterns are not in these files, so you add those yourself.

## Fine points

### How a row is written

A row of a table is a text in this form. The panel changes only this text.

```text
FK, NN  user_id: bigint = 0  (who ordered)
```

- Before the name stand the keys: `PK` for the primary key, `FK` for a foreign key, `NN` for a required column (`NOT NULL`), `UK` for a unique one, and `IX` for an index.
- Columns that are only unique together, or in one index, have the same number: `UK1`, `IX1`. A second number is their place when it is not that of the rows: `IX1.2`.
- The name of the table can have a description in brackets as well.

### In SQL and Drizzle

- A `CHECK`, a view, a trigger, and an index with a condition, an expression or another order do not come into the drawing. A window says what was left out and how often. It also names a table that a key `REFERENCES` and that is not in the text.
- Settings of storage, such as `ENGINE`, and rows (`INSERT`) are left out without a word.
- In an export, types that a database does not have get the name that they have there. Indexes get names of their own.
- The schema of Drizzle is for version 0.45 and for 1.0. It has no `relations`, as those are written another way in each of the two. A type that Drizzle has no function for gets a `customType`, and a type for SQLite becomes one of the five that Drizzle has there.

### Free drawings

- Texts that lie on a box, one below the other, are read as columns too. A column that is called `id` becomes the primary key, and a box with only a name gets one.
- With only a line chosen, “Make a relation of tables” makes tables of the boxes at its ends too.
- The column that refers is added. When one of the tables has it already, such as `user_id` for `users`, it is that one that refers.
- Notes stay as they are, and so does a box that has other boxes in it.

Who writes a `.megu` file without the editor, such as an AI, needs no more than `means`. `readDiagram` makes the table or the relation of it. Leave out `was`, which holds how a thing was before. In a `.drawio` file, `meguriMeans=table` in the style says the same.

```json
{ "kind": "shape", "id": "users", "parent": "layer", "shape": "rectangle", "box": [0, 0, 160, 80],
  "text": "users\nid bigint\nmail text", "means": { "as": "table" } },
{ "kind": "line", "id": "has", "parent": "layer", "from": { "thing": "users" }, "to": { "thing": "orders" },
  "means": { "as": "relation" } }
```

### DynamoDB and MongoDB

- For DynamoDB only JSON is read, and no YAML. Of a template, only its tables come in, and names that are made by functions such as `!Sub` do not.
- Of a validator of MongoDB, only the types are read. A collection without one has only its `_id` and its indexes.
- `text` and `2dsphere` indexes can be drawn and written, but no access pattern leads to them.
- The lines say what a key or an index can answer. How much data there is, how often it is read and what it costs is not looked at. MongoDB chooses its index with the data in mind, so ask `explain()` when the database is there.
