# Sample app

An app made with `meguri`, to grow here and to get a repository of its own later. Each page has one button that stands out; the rest is behind “…”. The address says which page it is, so the way back of the browser works. It has four parts:

- **DB**: the tables. Each has its rows, to change and to delete, also several at once, and its fields to change in a list. The ER diagram shows the same tables, and takes nothing but tables.
- **Boards**: a board has fields and buttons, put beside each other by dragging. It knows no table: a button only begins a flow. Numbers, charts and rows of the DB can stand on it too, which makes it a dashboard. A table gets one in one press. The rows on a board can be sorted, picked and pressed: each opens on a board of its own, where the fields say what is in the DB.
- **Flows**: a flow says what happens when a button is pressed: who approves it, also by a number such as the amount, and in which table it is saved. A field goes into the column of the same name. What is on its way is shown as cards.
- **Organization**: the units, and the people in them with their titles. Boards and flows can take names from it. They keep the name itself, so a later change here does not reach them.

None of them needs the others. A flow can be begun without a board, and rows can be put into a table by hand. From each of the first three the other two can be made in one press, with the same fields.

```sh
mise run build:sample
```

writes it to `dist/sample`. It needs a server, such as `bunx serve dist/sample`.

## Where it is kept

The pages know only the `Store` of [`src/store.ts`](src/store.ts). Now that is [`src/browserStore.ts`](src/browserStore.ts), which keeps all in this browser (IndexedDB).
To use a server, write another `Store` and name it in [`src/main.tsx`](src/main.tsx). All of its functions are asynchronous and may fail, and what goes through them is plain JSON.

Who may approve is not checked yet: that needs people who sign in, so it comes with the server. A server also has to check itself what it is sent, and runs the flows then.

## What it uses

Only `meguri/preact`, `@najimu/ui/preact`, `@najimu/organization/preact`, `@najimu/icons/preact` and `preact`, as an app elsewhere would. `tests/boundaries.test.ts` watches over it.
