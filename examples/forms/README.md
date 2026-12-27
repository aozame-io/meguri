# Forms and approvals in a React app

An app for requests. People make forms by dragging, draw who approves them, see how a form looks on a phone and a computer, and send requests
that go through that flow. The look is that of [Najimu](https://github.com/aozame-io/najimu); the drawings come from `meguri`.

- [`src/fields.ts`](src/fields.ts): what a form can ask, and the first form
- [`src/Field.tsx`](src/Field.tsx): how a field looks, the same while the form is made and when it is filled in
- [`src/FormBuilder.tsx`](src/FormBuilder.tsx) and [`src/Bar.tsx`](src/Bar.tsx): the form, with the buttons, the grid and the settings
- [`src/Preview.tsx`](src/Preview.tsx): the form at the width of a phone, a tablet and a computer
- [`src/flow.ts`](src/flow.ts) and [`src/FlowBuilder.tsx`](src/FlowBuilder.tsx): the flow, with a condition on a field of the form
- [`src/Request.tsx`](src/Request.tsx) and [`src/Inbox.tsx`](src/Inbox.tsx): the page to fill in, and the requests that were sent
- [`src/kinds.ts`](src/kinds.ts): all of it kept in this browser. An app of yours keeps it on its server
- [`src/words.ts`](src/words.ts): the words in English and Japanese, by the language of the browser or `?lang=ja`

The [guide](../../docs/forms.md) says more about each part.

```sh
npm install
npm run dev
```

`meguri` is not on npm yet, so `npm install` works from its first version on.
