# An approval flow in a React app

A small app in which somebody draws how expenses are approved, and everybody sees how far a claim is.

- [`src/flow.ts`](src/flow.ts): the steps that the app knows, which of them may be joined, what is still wrong, and the first flow
- [`src/Edit.tsx`](src/Edit.tsx): the editor with only those steps, and the fields of the app for the chosen one
- [`src/Claim.tsx`](src/Claim.tsx): a claim that goes through the flow, drawn by `DiagramView`
- [`src/App.tsx`](src/App.tsx): both on one page. The editor is loaded only when somebody asks for it

The [guide](../../docs/workflow.md) says more about each part.

```sh
npm install
npm run dev
```

`meguri` is not on npm yet, so `npm install` works from its first version on.
