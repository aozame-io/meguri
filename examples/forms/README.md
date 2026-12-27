# Forms and approvals in a React app

A small app for requests. People put a form together by dragging, draw who approves it, and send a request that goes through that flow.
The page is all the app's own, and only the drawing comes from `meguri`.

- [`src/fields.ts`](src/fields.ts): what a form can ask, and the first form
- [`src/Field.tsx`](src/Field.tsx): how a field looks, the same while the form is made and when it is filled in
- [`src/FormBuilder.tsx`](src/FormBuilder.tsx): the form, with the buttons and settings of the app
- [`src/flow.ts`](src/flow.ts) and [`src/FlowBuilder.tsx`](src/FlowBuilder.tsx): the flow, with a condition on a field of the form
- [`src/Request.tsx`](src/Request.tsx): the page to fill in, and the way of the request
- [`src/kept.ts`](src/kept.ts): both kept in this browser. An app of yours keeps them on its server

The [guide](../../docs/forms.md) says more about each part.

```sh
npm install
npm run dev
```

`meguri` is not on npm yet, so `npm install` works from its first version on.
