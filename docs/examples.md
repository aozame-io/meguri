# Examples to try

All of these run in your browser. Nothing is installed, and what you draw is not sent anywhere.

## Draw something

- **[The editor](https://aozame-io.github.io/meguri/demo/editor/)**: a flowchart, screens that you can click through, and an empty page. What you change is
  gone when you close the page, unless you download it.
- **[The app](https://aozame-io.github.io/meguri/app/)**: opens and saves files on your computer, and works without a network once it was opened. It can be
  installed on a computer, an iPhone or an iPad: [Diagram app](app.md) says how.

## In an app

Small React apps with the editor in them. What you change is kept in this browser.

| Example                                                               | What it shows                                                                                                      | Source                                                                                 |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| [One drawing](https://aozame-io.github.io/meguri/demo/react/)         | The app of [Getting started](start.md): it opens a drawing and saves it                                            | [`examples/react`](https://github.com/aozame-io/meguri/tree/main/examples/react)       |
| [An approval flow](https://aozame-io.github.io/meguri/demo/workflow/) | A claim that goes through a flow, and the editor to change that flow. More in [Workflows in your app](workflow.md) | [`examples/workflow`](https://github.com/aozame-io/meguri/tree/main/examples/workflow) |

## Every part of the editor

[The catalog](https://aozame-io.github.io/meguri/demo/catalog/) has a story for each kind of drawing and each tool, with the props of the editor to change.
Under “Parts” are the pieces that the editor is made of, each by itself: fields, icons, comments and panels.
It is made with [Soroe](https://aozame-io.github.io/soroe/). Its source is in
[`packages/catalog`](https://github.com/aozame-io/meguri/tree/main/packages/catalog).
