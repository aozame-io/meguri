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
| `size`  | The `width` and `height` of a new one. Left out, it goes by its text                                                     |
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

To have your own bar and panel around the drawing, and forms that people make themselves, see [Forms and approvals in your app](forms.md).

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

## How far it is

`DiagramView` shows a drawing and nothing more. With `states` each step looks like the state that it is in.

```tsx file=Progress.tsx
import { DiagramView, readDiagram, type StepState } from 'meguri/react';
import { use, useMemo } from 'react';

type State = 'done' | 'waiting' | 'sentBack';
const LOOKS: Record<State, StepState> = {
  done: { fill: '#d5e8d4', stroke: '#2d7600', says: 'Approved' },
  waiting: { fill: '#fff2cc', stroke: '#9a6700', strokeWidth: 3, says: 'Waiting' },
  sentBack: { fill: '#f8cecc', stroke: '#b0201a', dash: [4, 3], says: 'Sent back' },
};

type Props = {
  /** The saved drawing, once: another promise would load it again. */
  drawing: ReturnType<typeof readDiagram>;
  /** From what runs the flow, by the ids of the steps. */
  states: Record<string, State>;
};
export function Progress({ drawing, states }: Props) {
  const looks = useMemo(
    () => Object.fromEntries(Object.entries(states).map(([id, state]) => [id, LOOKS[state]])),
    [states],
  );
  return <DiagramView label="Expenses of June" diagram={use(drawing)} states={looks} />;
}
```

- A state has a `fill`, `stroke`, `strokeWidth`, `dash` and `opacity`, as far as you give them, and `says`: a word or two that stand
  below the text of the step. Not everybody tells the colors apart, and a screen reader says none of them, so do not leave it out.
  Lines have an id and take a state too.
- The view is a picture in the page. A page that shows only this does not load the editor: its script is about 100 KB when
  compressed, or 120 KB with `readDiagram`. The editor has 330 KB, and styles beside it. The view needs neither styles nor a
  `UiProvider`.
- It is in the first HTML of a server as well. The widths of texts are estimated there, and measured in the browser before
  the page is seen.
- It is as wide as there is room, up to its own size. For a wide flow on a phone, put it into an element with `overflow-x: auto`, and
  give it a `min-width` with `className`.
- The colors follow the `color-scheme` of your page, so the dark theme gets dark ones. `paper="white"` keeps it on white paper.
- To move about in a large drawing, take `<DiagramEditor readOnly />` instead. For a mail or a PDF, `withStates(diagram, states)` gives the drawing
  in these states to `drawPng` or `drawSvg`.

| Prop        | Type                           | What it does                                                        |
| ----------- | ------------------------------ | ------------------------------------------------------------------- |
| `label`     | `string`                       | What the drawing shows, in a few words, for screen readers          |
| `diagram`   | `Diagram`                      | The drawing                                                         |
| `page`      | `number`                       | Which page, from 0. Left out, the first                             |
| `states`    | `StepStates`                   | The state of steps and lines, by their ids                          |
| `onPress`   | `(step: WorkflowStep) => void` | A step was pressed. With it, each step is a button                  |
| `paper`     | `'theme' \| 'white'`           | Colors for the theme of the page, or white paper. Left out, `theme` |
| `className` | `string`                       | For its place on the page                                           |

### When a step is pressed

With `onPress` the app is told which step was pressed, for instance to show who approved it and when.

```tsx file=Pressed.tsx
import { DiagramView, type Diagram, type WorkflowStep } from 'meguri/react';
import { useState } from 'react';

export function Pressed({ diagram }: { diagram: Diagram }) {
  const [step, setStep] = useState<WorkflowStep>();
  return (
    <>
      <DiagramView label="Expenses of June" diagram={diagram} onPress={setStep} />
      <p role="status">
        {step === undefined ? '' : `${step.text}: ${step.data['approver'] ?? ''}`}
      </p>
    </>
  );
}
```

- You get the step as `workflowOf` gives it: `id`, `kind`, `text`, `data` and `box`. What lies in a step, such as an icon, counts as that step.
- Each step is a button then. The Tab key goes from one to the next, Enter and the space bar press it, and a screen reader reads its text
  and what `says` has. When the states change, the focus stays on the step.
- Lines are no buttons. A link on a step is left out, as a button cannot hold one.
- Without `onPress` the view stays a picture, and the Tab key passes by.

## A chart of your own numbers

`diagramFromChart` makes a drawing of one chart from the numbers of your app, such as for a dashboard. `as` is `column`, `bar`, `line` or
`pie`. It is drawn for the size that you give, so give the one that there is on the page: made smaller, its letters would be hard to read. A
number that is missing is `undefined`, which is not 0.

```tsx file=chart.tsx
import { diagramFromChart, DiagramView } from 'meguri/react';

const chart = diagramFromChart(
  {
    as: 'bar',
    series: ['Sum'],
    rows: [
      { label: 'Travel', values: [440] },
      { label: 'Books', values: [120] },
    ],
  },
  { width: 480, height: 240 },
);

export const Expenses = () => (
  <DiagramView label="Expenses: travel 440, books 120" diagram={chart} />
);
```

## All of it in an app

[`examples/workflow`](https://github.com/aozame-io/meguri/tree/main/examples/workflow) is a small React app with all of this: a claim that is approved step by step, and
the editor for how that goes, which is loaded only when somebody asks for it.
