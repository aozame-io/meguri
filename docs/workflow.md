# Workflows in your app

An app that runs flows, such as an approval, needs more than a picture: which steps there are, who does each, and where it
goes on from there. This guide puts such a flow into an app with `meguri`.

> `meguri` is not on npm yet. [Getting started](start.md) says how to put the editor into an app.

## A step is a shape with a kind

The app says what kinds of steps its flows are made of. In the drawing, a step is a shape whose data has the name of its
kind under `step`. Everything else on the page, such as a note or a frame, is only for the eye.

```ts file=steps.ts
import type { StepKind } from 'meguri/react';

export const STEPS: readonly StepKind[] = [
  { name: 'request', title: 'Request', shape: 'terminator', look: { fill: '#dae8fc' } },
  { name: 'approval', title: 'Approval', data: { approver: '' } },
  { name: 'condition', title: 'Condition', shape: 'rhombus', look: { fill: '#fff2cc' } },
  { name: 'notice', title: 'Notice', shape: 'document' },
  { name: 'end', title: 'Done', shape: 'terminator' },
];
```

| Part    | What it is                                                                                                               |
| ------- | ------------------------------------------------------------------------------------------------------------------------ |
| `name`  | What the file has for the kind. Keep it the same for good                                                                |
| `title` | What the kind is called, and what a new step says                                                                        |
| `shape` | Its form: `rectangle`, `roundedRectangle`, `terminator`, `rhombus`, `document`, `ellipse`, … Left out, it is a rectangle |
| `look`  | Its `fill`, `stroke`, `strokeWidth` and `dash`                                                                           |
| `data`  | The data that a new step has                                                                                             |

A step that is in a drawing keeps its look when you change the kind later.

## From the drawing to your data

`workflowOf` gives the steps of a page and the lines between them. Save this beside the drawing for what runs the flow, and
the drawing itself for the next edit.

```ts file=save.ts
import { workflowOf, writeDiagram, type Diagram } from 'meguri/react';

export async function save(diagram: Diagram): Promise<void> {
  const { steps, lines } = workflowOf(diagram);
  await fetch('/api/flows/expense', {
    method: 'PUT',
    body: JSON.stringify({ drawing: writeDiagram(diagram), steps, lines }),
  });
}

/** The steps that come after one. */
export function after(diagram: Diagram, id: string): string[] {
  const { lines } = workflowOf(diagram);
  return lines.flatMap(({ from, to }) => (from === id && to !== undefined ? [to] : []));
}
```

- A step has its `id`, its `kind`, its `text`, its `data`, and its place on the page as `box`.
- A line has the ids of the steps that it goes `from` and `to`, and a `text` and `data` too. `from` or `to` is `undefined`
  where the line ends at no step. A line that touches no step is left out.
- The ids stay the same for as long as the shape is there, also in the saved file.
- `workflowOf(diagram, 1)` is about the second page.

It works on a server too, from `@meguri-dev/core`, so that the server need not take the word of the browser.

## From your data to a drawing

`diagramFromWorkflow` makes a drawing of steps and lines that your app has already. Where a step has no `box`, all of them
get their places by the lines.

```ts file=first.ts
import { diagramFromWorkflow } from 'meguri/react';

import { STEPS } from './steps';

export const first = diagramFromWorkflow(
  {
    steps: [
      { id: 'start', kind: 'request' },
      { id: 'lead', kind: 'approval', text: 'Team lead', data: { approver: 'lead' } },
      { id: 'large', kind: 'condition', text: 'Over 1,000?' },
      { id: 'director', kind: 'approval', text: 'Director', data: { approver: 'director' } },
      { id: 'done', kind: 'end' },
    ],
    lines: [
      { from: 'start', to: 'lead' },
      { from: 'lead', to: 'large' },
      { from: 'large', to: 'director', text: 'Yes' },
      { from: 'large', to: 'done', text: 'No' },
      { from: 'director', to: 'done' },
    ],
  },
  { steps: STEPS },
);
```

`direction: 'down'` lets it go down the page. It throws a `DiagramError` when two things have the same id, when a line ends at a
step that is not there, and when the name of a piece of data has a space in it, which no file could hold. Steps and lines share their ids:
when both are numbered in your database, put something before one of them, such as `line-1`.
