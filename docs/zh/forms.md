# 应用中的表单与审批

在处理申请的应用中，用户会自己制作表单，并决定由谁审批。本指南用 `meguri` 的部件制作其中的三个部分：通过拖放组成的表单、填写答案的页面，以及申请所经过的流程。

> `meguri` 还没有发布到 npm。可以在这里试用各个部件：[制作表单](https://aozame-io.github.io/meguri/demo/catalog/?path=/story/diagrams-workflow--form-building)、[填写表单](https://aozame-io.github.io/meguri/demo/catalog/?path=/story/diagrams-workflow--filling-in)、[走审批流程](https://aozame-io.github.io/meguri/demo/workflow/)。

`DiagramEditor` 自带工具栏和面板。这里由应用提供这些部分，只使用其中的图：

- `DiagramCanvas` 是图本身，包含移动、选择、键盘操作和撤销。
- `StepButton` 是把新内容放到图上的按钮，可以拖动，也可以直接按下。它没有自己的外观。
- `useCanvas` 把它们与页面的其余部分连接起来。

它们都不要求页面上有 `@najimu/ui` 或 `UiProvider`。

## 表单可以问什么

字段就是放在表单里的[步骤](workflow.md#步骤是带有种类的图形)：有哪些种类由应用决定，也由应用绘制。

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

- `size` 是新字段的大小。高度是刚放上时的大致值，之后随内容而定；宽度由表单决定。
- `span` 表示新字段占表单 `columns` 中的几列。省略时为一列。
- `diagramFromForm` 生成图。第一个参数可以传入已有的字段列表：每个字段需要 `id` 和 `kind`，还可以带有 `text`、`data` 和 `span`。

## 组成表单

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

- 通过 `content` 由应用绘制每个字段，因此制作时看到的就是表单实际的样子。这里只供查看：按下会选中该字段。
- 字段可以拖动排序，也可以用方向键移动。用手指时，先按住片刻再拖动。按下按钮时，新字段放在所选字段之后；没有选择时放在最后。
- `chosen` 是正在设置的字段，`change` 可以修改它的 `text`、`data` 和 `span`。数据的值是文本，列表请按行书写或使用 `JSON.stringify`。
- 字段的高度随应用在其中绘制的内容而定，其他字段会相应让出位置。
- 比屏幕长得多的表单，会按宽度从顶部开始显示。
- 图所在区域的大小变化时（例如旋转平板），会重新调整显示范围。使用者移动或缩放过图之后，则保持其当前的显示。
- 表单本身不能被选中，因此不会被误移动，也不会连同所有字段一起被误删。

与[其他图](start.md#5-保存到服务器)一样，用 `writeDiagram` 保存。

## 网格与列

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

- `changeGrid` 显示或隐藏图后面的网格，并设置间距。网格显示时，移动的内容会与它对齐。表单字段的位置由表单的列决定，而不是网格。
- `changeColumns` 修改表单的列数。两者都可以撤销，并与图一起保存。

## 填写表单

`formOf` 返回列数 `columns` 和按顺序排列的 `fields`。填写页面属于应用，使用应用自己的组件和校验：`meguri` 不保存答案，也不校验答案。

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

- `FormFields` 按制作时的布局排列字段，列数随表单自身的宽度变化：小于 720 像素时最多两列，小于 480 像素（例如手机）时为一列。间距由 CSS 属性 `--meguri-form-gap` 设置。列数减少时，每个字段仍保持原来的宽度比例。
- 如果想在表单本身上制作自己的编辑界面，可以用 `marks` 给外层元素和每个字段的元素加上属性，例如拖放库用来识别的属性。
- 如果需要在其他宽度切换，请用 `columns` 和每个字段的 `span`，在应用的 CSS 中自行布局。
- 修改问题或移动字段后，字段的 `id` 不变，请用 `id` 保存答案。
- 从 `@meguri-dev/core` 导入时，`formOf` 也能在服务器上运行。请在服务器上按照保存的表单校验收到的答案。
- 请把提交时的表单和流程与每份申请一起保存。这样以后的修改只影响新的申请。

## 由谁审批

流程的制作方法相同，条件步骤可以选择表单中的字段。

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

- 从步骤旁边的箭头画线。`joins` 和 `check` 决定哪些可以相连、哪里还不对，找到的问题在 `canvas.problems` 中。
- `workflowOf` 返回步骤和线，供服务器运行流程。
- `DiagramView` 显示[申请进行到哪一步](workflow.md#显示进行到哪一步)。

## `DiagramCanvas` 的项目

| prop             | 类型                                                | 说明                                                                                                        |
| ---------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `label`          | `string`                                            | 用几个词说明这是什么图，供屏幕阅读器使用                                                                    |
| `canvas`         | `Canvas`                                            | `useCanvas` 的返回值                                                                                        |
| `diagram`        | `Diagram`                                           | 图，由应用保存时使用                                                                                        |
| `defaultDiagram` | `Diagram`                                           | 最初的图，由画布自己保存时使用                                                                              |
| `onChange`       | `(diagram: Diagram) => void`                        | 图被编辑时调用                                                                                              |
| `onSave`         | `(diagram: Diagram) => void`                        | 在图上按 Ctrl+S 或 ⌘S 时调用                                                                                |
| `workflow`       | `WorkflowRules`                                     | 步骤或字段的种类，以及 `joins` 和 `check`，与[工作流指南](workflow.md#规定哪些步骤可以连接以及检查错误)相同 |
| `content`        | `(step: WorkflowStep) => ReactNode`                 | 应用在步骤的位置上绘制的内容。返回 `null` 时保持图形原样                                                    |
| `screens`        | `Screens`                                           | 图中的真实界面，与编辑器相同                                                                                |
| `readOnly`       | `boolean`                                           | 只能查看，不能修改                                                                                          |
| `movesOnly`      | `boolean`                                           | 只能改变位置：移动图形、弯曲线条、把线条接到同一图形的另一条边。不能添加、改写文字或删除                    |
| `paper`          | `'theme' \| 'white'`                                | 使用适合页面主题的颜色，或白纸                                                                              |
| `words`          | `{ help?: string; typing?: string; back?: string }` | 告诉屏幕阅读器的文字；`back` 是图形移出画面时返回按钮上的文字。请使用应用的语言。省略时为英语               |
| `className`      | `string`                                            | 用于页面中的布局。高度与外层元素相同                                                                        |

### `useCanvas` 返回的内容

| 项目                                     | 说明                                                                                                                                              |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `chosen`                                 | 选中的步骤或线，仅在只选中一个时才有。线没有 `kind`                                                                                               |
| `problems`                               | `check` 找到的问题                                                                                                                                |
| `change(change)`                         | 修改所选内容的 `text`、`data` 或 `span`                                                                                                           |
| `choose(id)`                             | 选中某个步骤或线，并移动到可见位置；不传参数则取消选择                                                                                            |
| `add(kind)`                              | 放入一个新步骤，与按下 `StepButton` 相同                                                                                                          |
| `remove()`                               | 删除所选内容                                                                                                                                      |
| `undo()`, `redo()`, `canUndo`, `canRedo` | 撤销与重做                                                                                                                                        |
| `grid`, `changeGrid(change)`             | 图后面的网格：`shown` 表示是否显示，`size` 为间距                                                                                                 |
| `columns`, `changeColumns(columns)`      | 表单的列数                                                                                                                                        |
| `fit()`                                  | 显示整张图                                                                                                                                        |
| `diagram()`                              | 当前的图                                                                                                                                          |
| `stage`                                  | 编辑器能做的其他一切，与 [`@meguri-dev/core`](https://github.com/aozame-io/meguri/tree/main/packages/core) 相同。图出现在页面上之前为 `undefined` |

### `StepButton` 的属性

| 属性        | 说明                                                                                    |
| ----------- | --------------------------------------------------------------------------------------- |
| `canvas`    | `useCanvas` 的返回值                                                                    |
| `kind`      | 步骤种类的名称                                                                          |
| `children`  | 按钮上的内容                                                                            |
| `className` | 用于外观和布局                                                                          |
| `onPress`   | 按下时代替放入步骤的操作，例如先展示这是什么步骤，再用 `add(kind)` 放入。拖动仍照常使用 |
