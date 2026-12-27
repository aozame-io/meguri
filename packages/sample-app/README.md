# Sample app

An app made with `meguri`, to grow here and to get a repository of its own later. It has three parts that belong together:

- **DB**: the tables are drawn in the editor, and what is in them is listed.
- **Board**: a form. Each table has one, made of its columns and put together by dragging, and it is filled in there.
- **Workflow**: each table has a flow that says who approves, also by a number such as the amount. What was filled in is shown as cards, by who has to approve it.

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
