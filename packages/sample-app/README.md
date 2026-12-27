# Sample app

An app made with `meguri`, to grow here and to get a repository of its own later. It has three parts, each with a list of what there is:

- **DB**: the tables. They are drawn in the editor, which takes nothing but tables there, and what is in each of them is shown.
- **Boards**: a board is a form to fill in. It has a name and a table that it fills, and is put together by dragging. A table can have several, or none.
- **Flows**: a flow says who approves, also by a number such as the amount. A board can use one, and several boards can use the same. What was sent through it is shown as cards, by who has to approve it.

```sh
mise run build:sample
```

writes it to `dist/sample`. It needs a server, such as `bunx serve dist/sample`.

## Where it is kept

The pages know only the `Store` of [`src/store.ts`](src/store.ts). Now that is [`src/browserStore.ts`](src/browserStore.ts), which keeps all in this browser (IndexedDB).
To use a server, write another `Store` and name it in [`src/main.tsx`](src/main.tsx). All of its functions are asynchronous and may fail, and what goes through them is plain JSON.

Who may approve is not checked yet: that needs people who sign in, so it comes with the server. A server also has to check itself what it is sent.

## What it uses

Only `meguri/preact`, `@najimu/ui/preact` and `preact`, as an app elsewhere would. `tests/boundaries.test.ts` watches over it.
