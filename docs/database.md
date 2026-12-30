# Designing a database

Draw the tables of a database, read and write SQL and Drizzle, and design for DynamoDB and MongoDB. The SQL itself can be
edited beside the drawing too: see [From a text](text.md).

## Tables of a database

“Database table” under “Entities and relations” in the list of shapes is a table with a row for each column. Tables that come
[from a text](text.md), of SQL or of an entity relationship diagram, are the same.

With a table chosen, the format panel has its name, its description, and its columns. Press a column there or on the page to change its
name, its type, its default value and its description, to make it a key or required, and to move or delete it. “Refers to” makes it a foreign
key: it gets the type of the key there, and a line leads to it. “When that is deleted” is the `ON DELETE` of that key.
“Add a reference to” adds the column as well: `user_id` for the table `users`.

What the panel does is only text, so you can write a row on the page too, in this form:

```text
FK, NN  user_id: bigint = 0  (who ordered)
```

Before the name stand the keys: `PK` for the primary key, `FK` for a foreign key, `NN` for a required column (`NOT NULL`), and `UK`
for a unique one, and `IX` for an index. Columns that are only unique together, or in one index, have the same number: `UK1`, `IX1`. A second
number is their place when it is not that of the rows: `IX1.2`. The name of the table can have a description
in brackets as well.

With nothing chosen, “Tables of this page” in the format panel lists all tables, so that you can go to one and change it without looking for it in the drawing.
“Check of the tables” below it says what may not be right yet: a table without a primary key, a
foreign key without a line, or one with another type than what it refers to. A press on it goes there.

“Export the tables (SQL, Drizzle)…” in the File menu shows the tables on the page as SQL or as a schema of Drizzle for PostgreSQL, MySQL or SQLite. For a text that lists the
columns of each table, [make a document](documents.md#documents-of-a-drawing). Types that a database does not have get the name that they have there. Indexes get names of their own.

The schema of Drizzle is for version 0.45 and for 1.0. It has no `relations`, as those are written another way in each of the two. A type
that Drizzle has no function for gets a `customType`, and a type for SQLite becomes one of the five that Drizzle has there.

A drawing does not hold all that a database can have. When you insert SQL or a schema of Drizzle with a `CHECK`, a view, a trigger, or an index with more than its columns (a condition, an
expression, another order), a window says what did not come into the drawing and how often, and so does the format panel
with the whole diagram chosen. Where a key `REFERENCES` a table that the text does not make, its name is told, below the field
with the text as well. Settings of storage, such as `ENGINE`, and rows (`INSERT`) are left out without a word.

### Tables from a free drawing

You can draw first and decide later what it means. Write the name of the table in a box, and a column in each line below it, such as `id bigint`,
`mail (UK)` or only `name`. Then choose the box and press “Make a database table” in the format panel, or in the menu of the drawing. Texts that
lie on a box, one below the other, are read as well. A column that is called `id` becomes the primary key, and a box with only a name gets one.

- Lines between the boxes become relations. With only a line chosen, “Make a relation of tables” makes tables of the boxes at its ends too.
- Many of the table that the line goes to belong to one of the other, and it gets the column for that. When one of them has the column
  already (`user_id` for `users`), it is that one that refers. `1:N`, `N:1`, `1:1` or `N:M` on the line says it as well, and “Refer the other way” turns it around.
- Several things can be chosen at once. Notes stay as they are, and so does a box that has other boxes in it.
- Tables can be moved as before, and can stand among all other shapes.

“Back to a free drawing” makes them the shapes and lines that they were, with what you have changed since. The file keeps how they were, so this
works after it was saved, too.

Who writes a `.megu` file without the editor, such as an AI, needs no more than `means`. `readDiagram` makes the table or the relation of it:

```json
{ "kind": "shape", "id": "users", "parent": "layer", "shape": "rectangle", "box": [0, 0, 160, 80],
  "text": "users\nid bigint\nmail text", "means": { "as": "table" } },
{ "kind": "line", "id": "has", "parent": "layer", "from": { "thing": "users" }, "to": { "thing": "orders" },
  "means": { "as": "relation" } }
```

Leave out `was`, which holds how a thing was before. In a `.drawio` file, `meguriMeans=table` in the style says the same.

Press the line between two tables, and the panel also says what it means: which column refers to which table, one to many or one to one,
whether it is required, and what happens when that row is deleted.

## Designs for DynamoDB

DynamoDB has no joins, and finds things only by their keys. So a design for it begins with what is to be read, and not with the tables. “Design for
DynamoDB” among the [templates](shapes.md#templates) has three kinds of cards:

- **Access patterns**: what has to be read, and what is known by then
- **The table**, with its key and its indexes (GSI and LSI)
- **The kinds of items** in the table, with what their keys are made of

From each access pattern a line leads to the key or the index that answers it. The lines are made by what the cards say, and follow each
change. What stands on them is the call: `GetItem` or `Query`. An orange one costs more than it has to, because something is filtered, sorted afterwards or read once more.
A red one is a `Scan`: no key and no index answers it, so the whole table would be read.

With nothing chosen, the format panel lists how each access pattern is read, and what may not be right yet: a partition that takes all requests, two kinds of items
with the same key, or a number in a text key, where 10 comes before 9. With a row chosen, it has the condition for the keys, and a
field to write in the row.

All that a design knows stands in these rows, so you can write the whole design as a text as well. “Insert from text” takes it, and so does a file that
ends in `.dynamo`:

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

“Export the DynamoDB design…” in the File menu writes the tables with their keys and indexes as CloudFormation (JSON), as the input of
`aws dynamodb create-table`, or as a document in Markdown with the access patterns. Nothing is sent to AWS. The other way, a CloudFormation template or the
output of `aws dynamodb describe-table` becomes a design when it is opened or inserted. These files know nothing of access patterns and items, so you add those yourself.

- Only JSON is read, and no YAML. Of a template, only its tables come in, and names that are made by functions such as `!Sub` do not.
- How often something is read or written, and how large it is, is not looked at. The lines say what a key can answer, not what it costs.

## Designs for MongoDB

A design for MongoDB begins with what is to be read as well. “Design for MongoDB” among the [templates](shapes.md#templates) has two kinds of cards: the access patterns, and the
collections with their fields, references and indexes.

From each access pattern a line leads to the index that answers it. It says what `explain()` of MongoDB would say:

- **Blue**: `IXSCAN` with an index, or `_id`
- **Orange**: more work than it has to be. With `+ filter`, more is looked at than is given back. With `+ sort`, what is found is sorted in memory
- **Red**: `COLLSCAN`. No index answers it, so the whole collection would be read

A grey line shows which collection a field refers to. With nothing chosen, the format panel lists how each access pattern is read, and what may not be right yet: an index that another one makes needless, an index over
two lists, or a reference that `$lookup` cannot follow without reading everything.

In an index the order of the fields counts. Put those first that are known, then those that say the order, and then the ranges.

You can write the design as a text too, in “Insert from text” or in a file that ends in `.mongo`:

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

“Export the MongoDB design…” in the File menu writes a script for `mongosh`, which makes the collections with the types of their fields (`$jsonSchema`) and their indexes, or a document in Markdown. meguri
does not connect to a database: you run the script yourself. MongoDB then refuses documents that do not fit to these types, so try it on a copy first when there is data already.

The other way, a `.metadata.json` of `mongodump` becomes a design when it is opened or inserted. So does what this prints in `mongosh`:

```js nocheck
EJSON.stringify(
  db
    .getCollectionInfos({ type: 'collection' })
    .map((one) => ({ ...one, indexes: db.getCollection(one.name).getIndexes() })),
);
```

- Only the types of a validator are read. References and access patterns are not in these files, so you add those yourself. A collection without a validator has only its `_id` and its indexes.
- How much data there is and how often it is read is not looked at. MongoDB chooses with that in mind, so ask `explain()` when the database is there.
- `text` and `2dsphere` indexes can be drawn and written, but no access pattern leads to them.
