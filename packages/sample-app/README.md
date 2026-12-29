# Sample app

An app made with `meguri`, to grow here and to get a repository of its own later. The bar on top has the name of the page, the way back and what can be done there, so the page itself has all the room. One button stands out; the rest is behind “…”. The address says which page it is, so the way back of the browser works. It has three parts:

- **DB**: the tables. Each has its rows, to change and to delete, also several at once, and its fields to change in a list. The ER diagram shows the same tables in the words of the app (`src/drawnTables.ts`), and only their places and those of the lines can be changed there. What is changed in the fields waits in a draft: the DB has it only after somebody has looked at the list of all changes and applied them.
  Rows go along when the tables change: a value that does not fit the new kind is asked for before.
  A **view** shows a table together with those that it refers to, up to three away, as one. Each row of its table stays one row, and what is not referred to is empty (a left join), so sums count nothing twice. Boards show it like a table; it cannot be written to.
  Each change that the DB gets is a **migration**: it has a number and a name, says what it did, and keeps the tables of before and after.
  Before it is applied, it runs on a copy of the rows (`src/trial.ts`), and it can be applied only when that worked: the page shows each value before and after, or what a DB would not take.
  What goes by itself is moved by itself (`src/migrate.ts`). For the rest there is JavaScript: `up(db, old)` gets the rows in their new form and as they were, by the names in the DB, and changes or returns them. It runs in a worker in a sandboxed frame (`src/sandbox.ts`), so it reaches neither the network, nor the store, nor the page, and it is stopped after 5 seconds.
  The newest one can be taken back, and applied again: what was filled in since stays. That goes by itself unless data went away or code moved it; then the code needs `down(db, old)` too. The trial says beforehand whether the way back is there, and how many values do not come back as they were.
  Nothing of this asks for SQL. Its page has the migration as a file for any DB (`src/plainMigration.ts`): the tables before and after, with what each table and column was called, and the JavaScript. For PostgreSQL it can be had as SQL too (`writeSqlChanges` of meguri), without what the JavaScript does.
  A **snapshot** is the other way back, with all data as it was: it keeps the tables and their rows, to look at and to go back to. One is taken by itself before tables are changed or deleted, and before going back; the newest ten of those stay. One is also taken before rows change: changes within five minutes share it, a deletion always gets its own, and the newest twenty stay. Boards, flows and views are not in it.
- **Boards**: a board has fields and buttons. It is put together on the board itself, as large as it is used, much like a dashboard of New Relic: each part has a bar to drag it, to set it and to delete it, and an edge to drag for its width, in twelve columns. “Add a part” shows each kind with a sample and what it is for, and then the new part with its settings; only the last press puts it on the board. All of it can be undone. A board knows no table: a button only begins a flow. There can be several buttons, each with a flow of its own or for one that can begin in several ways, as on the first board for expenses. Numbers, charts and rows of the DB can stand on it too, which makes it a dashboard. A table gets one in one press. The rows on a board can be sorted, picked and pressed: each opens on a board of its own, where the fields say what is in the DB. They stand below each other in a table or each on a card (`src/cards.tsx`); a setting makes one out of the other. A list shows all rows, or only those that somebody has chosen one by one. The boards themselves are a table to list, so a board can be a menu of others.
  The lists of boards, flows and tables can be read below each other or on cards, where a board and a flow show what they look like. The browser remembers which (`useLook`).
- **Flows**: a flow says what a press on a button does. It adds a row to a table, or changes the row that is open on the board, and conditions lead one way or the other, by a number such as the amount or by any other value. A field goes into the column of the same name. What else is written is up to who makes the flow: into any column a value, a name, who presses, the day, or what another field says (`src/sets.ts`). One press writes all at once, or nothing (`src/press.ts`). A flow can **wait for a button** on its way: that step writes in the row, such as “Waits for approval” and who has it, and each line from it is a button with which it goes on (`src/waits.ts`). Where a row waits is known only by these values, so nothing of it is kept beside the DB, and somebody who changes them there moves the row. The drawing says at each such step how many wait.

**An approval** is nothing of its own. How a claim stands and whose turn it is are ordinary columns of the table of the expenses, and each press is a row of another table: who decided, what came of it, what they said and when. One flow leads from the claim to the last approval, with every way back in between, and waits for “Approve”, “Send back” and “Ask again”. These are buttons of an ordinary board that is opened on a row, which shows the records of that row too: each says which button of the flow it is, and is there only while the flow waits for it at that row, and only for whom the row is assigned to, or who asked for it. How far all of them are is seen on one more board. `src/approvals.ts` and `src/approvalBoards.ts` make this for the first start and for the templates; afterwards it can all be changed or deleted like the rest.

**The first tables** say nothing twice: units, titles, people, categories and states are in tables of their own, and the others refer to them (`src/seedTables.ts`). Three views put them together again, to be read (`src/seedViews.ts`). The templates do the same (`src/normal.ts`), and use a table on that is there already. What older versions kept as names is brought into these tables (`src/upgradeNormal.ts`), as long as the flow for the expenses is as the app has made it.

The organization is in the DB like all else: the units are one table, which refers to itself, and the people are another one, which refers to the units. `Design.people` says which tables and columns these are, and the app reads out of their rows who there is (`src/organization.ts`). The board “Organization” of the first start has only parts like any others: a tree chart of the units with the people in them, and both tables. It can be changed, copied and deleted, and the people stay. Boards and flows can take names from the organization. They keep the name itself, so a later change there does not reach them.

A table on a board is there to look at, unless its part says who can add and change rows there: everybody, or a person, a title or a unit.

What the app itself keeps can be shown like a table too: the names of its boards and flows (`src/appTables.ts`). These rows are read out of them each time, so they are never behind. They are not in the ER diagram and cannot be written to.

None of the three needs the others. A flow can be begun without a board, and rows can be put into a table by hand. From each of them the other two can be made in one press, with the same fields.

An empty board offers templates, such as one for a leave: [`src/templates.ts`](src/templates.ts) makes the board, its table and its flows at once, and the boards for approvals where they are needed, ready to be used. They are like any others afterwards. Settings that can be left as they are stand under “More settings”.

```sh
mise run build:sample
```

writes it to `dist/sample`. It needs a server, such as `bunx serve dist/sample`.

## Where it is kept

The pages know only the `Store` of [`src/store.ts`](src/store.ts). Now that is [`src/browserStore.ts`](src/browserStore.ts), which keeps all in this browser (IndexedDB).
To use a server, write another `Store` and name it in [`src/main.tsx`](src/main.tsx). All of its functions are asynchronous and may fail, and what goes through them is plain JSON.

That server may have any DB, with SQL or without. The app itself joins tables, checks what is required, unique or referred to, and moves the rows, so the DB only has to keep items by a key. `replace` gets only the rows that a change of the tables makes different, and the ids of those that go, so a new field with nothing in it writes none. In a relational DB it is one transaction, and the snapshot before it is a copy that the DB makes itself (`INSERT … SELECT`). It can still be more than one transaction takes in some DBs (100 items in DynamoDB): write the new rows beside the old ones, and then let one small write say which are those of now. [`tests/limitedStore.ts`](tests/limitedStore.ts) does so on a DB with such limits, and the tests stop it half way.

What the app does not have yet: it reads all rows when it starts (those of the snapshots only when one is opened), and it does not see what others write meanwhile. Both matter with many rows or people, whatever the DB is.

People keep what they made when the app gets newer. After a change of the kept form, raise `VERSION` in [`src/upgrade.ts`](src/upgrade.ts) and add the step that brings what was kept before; do not rename the store.

## Who uses it, and the colors

On top of the page one of the people of the organization is chosen as the user. A row says who saved it last, and a button that is only for whom a row is assigned to goes by a person, a title or a unit. Where nobody has that name, or where there are no people, everybody has it.

A board can go by the user too. Its tables, numbers and charts can be picked by “who uses the app” or “the unit of who uses it”, and each part can be for a person, a title or a unit only. The board “For you” does all of it with tables alone: what is assigned to the user, what they asked for, and a list of the boards with which something can be asked for, chosen one by one. While a board is put together, what the user will not see is pale: choose another one on top of the page to see it as they do.

This keeps nobody out: anyone can choose anyone, and the browser has all of it. For people who sign in, change `userIn` in [`src/user.ts`](src/user.ts), the one place that says who it is. A server has to check itself who may do what and what it is sent, and runs the flows then.

There the brightness and the accent color are chosen too. They are kept for this browser, and the drawings and charts follow them. So is the width of the menu at the side, which is changed by dragging its edge.

## What it uses

Only `meguri/preact`, `@najimu/ui/preact`, `@najimu/organization/preact`, `@najimu/icons/preact` and `preact`, as an app elsewhere would. `tests/boundaries.test.ts` watches over it.
