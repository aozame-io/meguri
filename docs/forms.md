# Forms and approvals in your app

In an app for requests, the people who use it make the forms themselves, and say who approves what is sent. This guide builds
the three parts of that with pieces of `meguri`: a form that is put together by dragging, the page that asks for the answers, and
the flow that a request goes through.

> `meguri` is not on npm yet. You can try the pieces here: [make a form](https://aozame-io.github.io/meguri/demo/catalog/?path=/story/diagrams-workflow--form-building), [fill it in](https://aozame-io.github.io/meguri/demo/catalog/?path=/story/diagrams-workflow--filling-in), and
> [send it through a flow](https://aozame-io.github.io/meguri/demo/workflow/).

`DiagramEditor` comes with its own bar and panels. Here the app has its own, and takes only the drawing:

- `DiagramCanvas` is the drawing, with moving, choosing, the keyboard and undo.
- `StepButton` is a button that puts something new on it, dragged or pressed. It has no look of its own.
- `useCanvas` joins them with the rest of your page.

None of them needs `@najimu/ui` on the page or a `UiProvider`.

## What a form can ask

A field is a [step](workflow.md#a-step-is-a-shape-with-a-kind) that lies in a form: your app says which kinds there are, and draws them.

```tsx file=fields.tsx
import { diagramFromForm, type StepKind, type WorkflowStep } from 'meguri/react';

const size = { width: 260, height: 84 };
export const FIELDS: readonly StepKind[] = [
  { name: 'text', title: 'Text', size },
  { name: 'number', title: 'Number', size },
  { name: 'long', title: 'Long text', size: { width: 260, height: 140 }, span: 2 },
];

export const blank = diagramFromForm([], { steps: FIELDS, columns: 2 });

/** A field as it is filled in, for the builder too. */
export function Field({ field }: { field: WorkflowStep }) {
  const asked = { name: field.id, required: field.data['required'] === 'yes' };
  return (
    <label className="field">
      {field.text}
      {field.kind === 'long' ? (
        <textarea {...asked} />
      ) : (
        <input {...asked} type={field.kind === 'number' ? 'number' : 'text'} />
      )}
    </label>
  );
}
```

- `size` is how large a new one is. Give it about the height that your field has, for the first moment. The form gives it its width.
- `span` says over how many `columns` of the form a new one goes. Left out, it is one.
- `diagramFromForm` makes the drawing. Its first argument is a list of fields that you have already, each with an `id`, a `kind`, and
  if you like a `text`, `data` and `span`.

## Putting a form together

```tsx file=FormBuilder.tsx
import { DiagramCanvas, StepButton, useCanvas, type Diagram } from 'meguri/react';

import { Field, FIELDS } from './fields';

// Fields are not joined by lines
const workflow = { steps: FIELDS, joins: () => false };

type Props = { diagram: Diagram; onChange: (diagram: Diagram) => void };
export function FormBuilder({ diagram, onChange }: Props) {
  const canvas = useCanvas();
  const { chosen, change, remove, undo, canUndo } = canvas;
  return (
    <div style={{ display: 'grid', grid: '560px / 150px 1fr 240px' }}>
      <div>
        {FIELDS.map(({ name, title }) => (
          <StepButton key={name} canvas={canvas} kind={name}>
            {title}
          </StepButton>
        ))}
        <button type="button" disabled={!canUndo} onClick={undo}>
          Undo
        </button>
      </div>
      <DiagramCanvas
        label="The form"
        canvas={canvas}
        diagram={diagram}
        onChange={onChange}
        workflow={workflow}
        content={(field) => <Field field={field} />}
      />
      {chosen !== undefined && (
        <div key={chosen.id}>
          <label>
            Question
            <input
              value={chosen.text}
              onChange={(event) => change({ text: event.currentTarget.value })}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={chosen.data['required'] === 'yes'}
              onChange={(event) =>
                change({ data: { required: event.currentTarget.checked ? 'yes' : undefined } })
              }
            />
            Has to be filled in
          </label>
          <button type="button" onClick={() => change({ span: 2 })}>
            As wide as the form
          </button>
          <button type="button" onClick={remove}>
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
```

- With `content` the app draws each field, so the form looks there as it will. It is only looked at: a press chooses the field.
- A field is dragged to its place, or moved with the arrow keys. A finger holds it for a moment first. A press on a button puts it behind the chosen field, or last.
- `chosen` is the field to change, and `change` sets its `text`, its `data` and its `span`. Data is text; write a list as lines or with
  `JSON.stringify`.
- A field gets as high as what you draw in it, and the others make room.
- A form that is much higher than the screen is shown from its top, as wide as there is room.
- The view goes by its room again when that changes, such as when a tablet is turned, until somebody has moved or zoomed it.
- The form itself cannot be chosen, so nobody moves or deletes it with all its fields.

Save it with `writeDiagram`, as [any other drawing](start.md#5-keep-it-on-your-server).

## The grid and the columns

```tsx file=Bar.tsx
import type { Canvas } from 'meguri/react';

export function Bar({
  canvas: { grid, changeGrid, columns = 1, changeColumns },
}: {
  canvas: Canvas;
}) {
  return (
    <>
      <label>
        <input
          type="checkbox"
          checked={grid.shown}
          onChange={(event) => changeGrid({ shown: event.currentTarget.checked })}
        />
        Grid
      </label>
      <label>
        Grid size
        <select
          value={grid.size}
          onChange={(event) => changeGrid({ size: Number(event.currentTarget.value) })}
        >
          {[5, 10, 20, 40].map((size) => (
            <option key={size}>{size}</option>
          ))}
        </select>
      </label>
      <label>
        Columns
        <select
          value={columns}
          onChange={(event) => changeColumns(Number(event.currentTarget.value))}
        >
          {[1, 2, 3, 4].map((count) => (
            <option key={count}>{count}</option>
          ))}
        </select>
      </label>
    </>
  );
}
```

- `changeGrid` shows or hides the lines behind the drawing, and sets how far they are from each other. While they are seen, what is moved
  keeps to them. The fields of a form have their places from its columns.
- `changeColumns` divides the form into other columns. Both can be undone, and are saved with the drawing.

## Filling it in

`formOf` gives the `columns` and the `fields` in their order. The page that asks is yours, with your components and your checks: `meguri`
does not keep answers and does not check them.

```tsx file=Request.tsx
import { FormFields, formOf, type Diagram } from 'meguri/react';

import { Field } from './fields';

export function Request({ form }: { form: Diagram }) {
  const asked = formOf(form);
  return (
    <form
      action={async (data) => {
        const answers = Object.fromEntries(asked.fields.map(({ id }) => [id, data.get(id)]));
        await fetch('/api/requests', { method: 'POST', body: JSON.stringify(answers) });
      }}
    >
      <FormFields form={asked}>{(field) => <Field field={field} />}</FormFields>
      <button type="submit">Send</button>
    </form>
  );
}
```

- `FormFields` places the fields as they were put together. It goes by its own width: two columns at most below 720 pixels, and one below
  480, such as on a phone. The gap is the CSS property `--meguri-form-gap`. With fewer columns each field
  keeps its share of the width.
- For an editor of your own on the form itself, `marks` gives attributes to the element around all fields and to each one, such as those that
  a library for dragging looks for.
- For other widths, lay out `columns` and the `span` of each field with CSS of your own.
- The `id` of a field stays the same when its question is changed or it is moved, so keep the answers by it.
- `formOf` works on a server too, from `@meguri-dev/core`. Check there what was sent, by the saved form.
- Keep with each request the form and the flow that it was sent with. Then a later change is only for new requests.

## Who approves it

The flow is made in the same way, and a condition can ask for a field of the form.

```tsx file=FlowBuilder.tsx
import {
  DiagramCanvas,
  formOf,
  StepButton,
  useCanvas,
  type Diagram,
  type StepKind,
} from 'meguri/react';

const STEPS: readonly StepKind[] = [
  { name: 'request', title: 'Request', shape: 'terminator' },
  { name: 'condition', title: 'Condition', size: { width: 180, height: 64 } },
  { name: 'approval', title: 'Approval' },
];

type Props = { form: Diagram; flow: Diagram; onChange: (flow: Diagram) => void };
export function FlowBuilder({ form, flow, onChange }: Props) {
  const canvas = useCanvas();
  const { chosen, change } = canvas;
  const numbers = formOf(form).fields.filter(({ kind }) => kind === 'number');
  return (
    <div style={{ display: 'grid', grid: '560px / 150px 1fr 240px' }}>
      <div>
        {STEPS.map(({ name, title }) => (
          <StepButton key={name} canvas={canvas} kind={name}>
            {title}
          </StepButton>
        ))}
      </div>
      <DiagramCanvas
        label="The flow"
        canvas={canvas}
        diagram={flow}
        onChange={onChange}
        workflow={{ steps: STEPS }}
        content={({ kind, data }) =>
          kind === 'condition' ? (
            <p>{numbers.find(({ id }) => id === data['field'])?.text ?? 'Nothing chosen'}</p>
          ) : null
        }
      />
      {chosen !== undefined && 'kind' in chosen && chosen.kind === 'condition' && (
        <select
          aria-label="Which number"
          value={chosen.data['field'] ?? ''}
          onChange={(event) => change({ data: { field: event.currentTarget.value } })}
        >
          <option value="">Choose</option>
          {numbers.map(({ id, text }) => (
            <option key={id} value={id}>
              {text}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
```

- Lines are drawn from the arrows beside a step. `joins` and `check` say what may be joined and what is still wrong, and `canvas.problems` has what was found.
- `workflowOf` gives the steps and lines for what runs the flow on your server.
- `DiagramView` shows [how far a request is](workflow.md#how-far-it-is).

## The parts of `DiagramCanvas`

| Prop             | Type                                                | What it does                                                                                                                                                       |
| ---------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `label`          | `string`                                            | What is drawn here, in a few words, for screen readers                                                                                                             |
| `canvas`         | `Canvas`                                            | From `useCanvas`                                                                                                                                                   |
| `diagram`        | `Diagram`                                           | The drawing, when the app keeps it                                                                                                                                 |
| `defaultDiagram` | `Diagram`                                           | The drawing to begin with, when the canvas keeps it                                                                                                                |
| `onChange`       | `(diagram: Diagram) => void`                        | An edit was made                                                                                                                                                   |
| `onSave`         | `(diagram: Diagram) => void`                        | Ctrl+S or ⌘S on the drawing                                                                                                                                        |
| `workflow`       | `WorkflowRules`                                     | The kinds of steps or fields, with `joins` and `check` as in the [workflow guide](workflow.md#what-may-be-joined-and-what-is-still-wrong)                          |
| `content`        | `(step: WorkflowStep) => ReactNode`                 | What the app draws in the place of a step. With `null` the step stays as it is drawn                                                                               |
| `screens`        | `Screens`                                           | Real screens in the drawing, as in the editor                                                                                                                      |
| `readOnly`       | `boolean`                                           | To look at, and not to change                                                                                                                                      |
| `movesOnly`      | `boolean`                                           | Only places can be changed: shapes are moved, and lines bent or tied to another side of the same shape. Nothing is added, typed in or deleted                      |
| `paper`          | `'theme' \| 'white'`                                | Colors for the theme of the page, or white paper                                                                                                                   |
| `words`          | `{ help?: string; typing?: string; back?: string }` | What screen readers are told, and with `back` what the button says that leads back to a drawing out of sight. In the language of your app; left out, it is English |
| `className`      | `string`                                            | For its place on the page. It is as high as the element around it                                                                                                  |

### What `useCanvas` gives

| Part                                     | What it is                                                                                                                                                             |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `chosen`                                 | The step or the line that is chosen, when it is only one. A line has no `kind`                                                                                         |
| `problems`                               | What your `check` found                                                                                                                                                |
| `change(change)`                         | Changes the `text`, `data` or `span` of what is chosen                                                                                                                 |
| `choose(id)`                             | Chooses a step or a line and brings it into sight; with nothing, lets go                                                                                               |
| `add(kind)`                              | Puts a new step on the page, as a press on its `StepButton`                                                                                                            |
| `remove()`                               | Takes away what is chosen                                                                                                                                              |
| `undo()`, `redo()`, `canUndo`, `canRedo` | Steps back and on again                                                                                                                                                |
| `grid`, `changeGrid(change)`             | The lines behind the drawing: whether they are `shown`, and their `size`                                                                                               |
| `columns`, `changeColumns(columns)`      | Into how many columns the form is divided                                                                                                                              |
| `fit()`                                  | Shows the whole drawing                                                                                                                                                |
| `diagram()`                              | The drawing as it is now                                                                                                                                               |
| `stage`                                  | All else that the editor can do, as in [`@meguri-dev/core`](https://github.com/aozame-io/meguri/tree/main/packages/core). `undefined` until the drawing is on the page |

### What `StepButton` takes

| Prop        | What it does                                                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `canvas`    | From `useCanvas`                                                                                                                                       |
| `kind`      | The name of the kind of step                                                                                                                           |
| `children`  | What is on the button                                                                                                                                  |
| `className` | For its look and its place                                                                                                                             |
| `onPress`   | What a press does in place of putting the step on the page, such as showing first what it is. `add(kind)` puts it there then. Dragging works as before |
