# Examples to try

All of these run in your browser. Nothing is installed, and what you draw is not sent anywhere.

## Draw something

- **[The editor](https://aozame-io.github.io/meguri/demo/editor/)**: a flowchart, screens that you can click through, and an empty page. What you change is
  gone when you close the page, unless you download it.
- **[The app](https://aozame-io.github.io/meguri/app/)**: opens and saves files on your computer, and works without a network once it was opened. It can be
  installed on a computer, an iPhone or an iPad: [Diagram app](app.md) says how.

## In an app

Small React apps with the editor in them. What you change is kept in this browser.

| Example                                                                     | What it shows                                                                                                                                                                                                                                           | Source                                                                                     |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| [One drawing](https://aozame-io.github.io/meguri/demo/react/)               | The app of [Getting started](start.md): it opens a drawing and saves it                                                                                                                                                                                 | [`examples/react`](https://github.com/aozame-io/meguri/tree/main/examples/react)           |
| [An approval flow](https://aozame-io.github.io/meguri/demo/workflow/)       | A claim that goes through a flow, and the editor to change that flow. More in [Workflows in your app](workflow.md)                                                                                                                                      | [`examples/workflow`](https://github.com/aozame-io/meguri/tree/main/examples/workflow)     |
| [Form maker](https://aozame-io.github.io/meguri/demo/form-maker/)           | Only forms, with much to set: 14 parts, checks, parts that wait for an answer, and several pages. One page to make a form, one to fill it in, one to read what was filled in. The paper to print and the lists of what was filled in are made there too | [`examples/form-maker`](https://github.com/aozame-io/meguri/tree/main/examples/form-maker) |
| [Forms and approvals](https://aozame-io.github.io/meguri/demo/forms/)       | A form put together by dragging, a request that is filled in with it, and the flow it goes through. The page is the app's own, and only the drawing is from `meguri`. More in [Forms and approvals in your app](forms.md)                               | [`examples/forms`](https://github.com/aozame-io/meguri/tree/main/examples/forms)           |
| [Tables, boards and flows](https://aozame-io.github.io/meguri/demo/sample/) | An app of its own: a database that is drawn, boards, which are forms to fill its tables, and flows that what is sent goes through, with cards. It is for Preact                                                                                         | [`packages/sample-app`](https://github.com/aozame-io/meguri/tree/main/packages/sample-app) |

## Every part of the editor

[The catalog](https://aozame-io.github.io/meguri/demo/catalog/) has a story for each kind of drawing and each tool, with the props of the editor to change.
It is made with [Soroe](https://aozame-io.github.io/soroe/). Its source is in
[`packages/catalog`](https://github.com/aozame-io/meguri/tree/main/packages/catalog).
