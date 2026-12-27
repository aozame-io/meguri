# A form maker in React

Only forms, without approvals: one page to make a form, one to fill it in, one to read what was filled in. The look is that of
[Najimu](https://github.com/aozame-io/najimu); the drawing in which the parts are dragged comes from `meguri`.

- [`src/parts.ts`](src/parts.ts): the 14 parts, and what only some of them have
- [`src/Part.tsx`](src/Part.tsx): how a part looks, the same while the form is made and when it is filled in
- [`src/Maker.tsx`](src/Maker.tsx) and [`src/Settings.tsx`](src/Settings.tsx): the form, and what is set for the chosen part
- [`src/form.ts`](src/form.ts): which parts are shown after which answers, the pages, and the checks
- [`src/Filling.tsx`](src/Filling.tsx) and [`src/Reading.tsx`](src/Reading.tsx): the pages to fill it in and to read it
- [`src/templates.ts`](src/templates.ts): forms to begin with
- [`src/kept.ts`](src/kept.ts): all of it kept in this browser. An app of yours keeps it on its server
- [`src/words.ts`](src/words.ts): the words in English and Japanese, by the language of the browser or `?lang=ja`

The [guide](../../docs/forms.md) says how the pieces of `meguri` go together. [`examples/forms`](../forms) has requests and approvals too.

```sh
npm install
npm run dev
```

`meguri` is not on npm yet, so `npm install` works from its first version on.
