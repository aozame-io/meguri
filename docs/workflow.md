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

## Only your steps in the editor

With `workflow` the editor is there for your flows. The list has your steps in place of the shapes, a press on an arrow beside a
step adds the next one, and the panel has what you ask of the chosen step.

```tsx file=Flow.tsx
import { DiagramEditor, type WorkflowOptions } from 'meguri/react';

import { first } from './first';
import { save } from './save';
import { STEPS } from './steps';

const workflow: WorkflowOptions = {
  steps: STEPS,
  settings: (chosen, change) =>
    'kind' in chosen && chosen.kind === 'approval' ? (
      <label>
        Who approves
        <select
          value={chosen.data['approver']}
          onChange={(event) => change({ data: { approver: event.currentTarget.value } })}
        >
          <option value="">Nobody yet</option>
          <option value="lead">Team lead</option>
          <option value="director">Director</option>
        </select>
      </label>
    ) : null,
};

export function Flow() {
  return (
    <DiagramEditor
      label="Expenses"
      defaultDiagram={first}
      workflow={workflow}
      onSave={(diagram) => {
        void save(diagram);
      }}
    />
  );
}
```

- `settings` gets the chosen step, or the chosen line between steps, which has no `kind`. What it gives back stands in the panel:
  any fields of your framework. With `null` the panel says that there is nothing to set.
- `change` sets the `data` that you name, and the `text` if you like. Data that you do not name stays, and `undefined` takes a
  piece away. Typing in one field is undone in one step.
- Data is text, as it is in the file. Write a number or a list as text, such as with `JSON.stringify`.
- Without `settings` each piece of data that the kind has gets a field for text, called by its name.
- The pen, the texts and our templates are left out. Those of your own, from `templates`, are still there.
- The list does not keep other shapes out of a file: what is pasted, or was drawn elsewhere, stays, and is no step.

## What may be joined, and what is still wrong

Give `joins` and `check` beside the `steps` in `workflow`, and the editor keeps to the first and shows what the second finds.

```ts file=rules.ts
import type { WorkflowOptions } from 'meguri/react';

/** Nothing goes into a request, and nothing on from the end. */
export const joins: WorkflowOptions['joins'] = (from, to) =>
  from.kind !== 'end' && to.kind !== 'request';

export const check: WorkflowOptions['check'] = ({ steps, lines }) => [
  ...(steps.some(({ kind }) => kind === 'end') ? [] : [{ text: 'The flow has no end.' }]),
  ...steps
    .filter(({ id, kind }) => kind !== 'end' && !lines.some(({ from }) => from === id))
    .map(({ id, text }) => ({ on: id, text: `Nothing comes after “${text}”.` })),
  ...lines
    .filter(({ from, to }) => from === undefined || to === undefined)
    .map(({ id }) => ({ on: id, text: 'This line ends at no step.' })),
];
```

- `joins` says whether a line may go from the one step to the other. While a line is drawn, a step that it cannot end at has a red
  frame, and the line is gone when it is let go there. The arrows beside a step add only what may come after it, and a step that
  nothing may follow has none. It is asked for a step that is not made yet too, which has the `id` `''`.
- `check` gets the workflow of the page that is seen, as `workflowOf` gives it, after each edit. Each thing that it finds has a
  `text`, and with `on` the id of the step or the line that it is about. That one gets a sign on the drawing, and the panel
  lists all of them while nothing is chosen. A press on one leads there.
- Neither keeps a wrong drawing from being saved, as a flow is often left half done. What was pasted, or drawn before the rule was there,
  can break `joins` too. So look at it again before a flow is run, on the server too: `check?.(workflowOf(diagram))`.
