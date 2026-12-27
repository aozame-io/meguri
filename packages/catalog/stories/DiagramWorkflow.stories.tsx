/** @jsxImportSource #jsx */
import { Button, Select, TextArea, TextField } from '@najimu/ui/preact';
import type { Meta, StoryObj } from '@soroe/soroe';
import {
  DiagramCanvas,
  DiagramEditor,
  DiagramView,
  FormFields,
  formOf,
  StepButton,
  useCanvas,
  type DiagramEditorProps,
  type WorkflowOptions,
  type WorkflowStep,
} from 'meguri/preact';

import { useState } from '#hooks';

import { inEnglish } from '../texts/language';
import { addField, chooseApprover, goToMistake, openStep } from './diagramWorkflow';
import { fields, form } from './sampleForm';
import { approvalSteps, check, expenses, joins, progress, unfinished } from './sampleWorkflow';

import s from './workflow.module.css';

const LOCKED = { control: false } as const;
/** `DiagramEditor` with `workflow`: an app has its own flows drawn, such as the way of an approval. */
const meta: Meta<DiagramEditorProps> = {
  title: 'Diagrams/Workflow',
  component: DiagramEditor,
  args: { label: 'Expenses', defaultDiagram: expenses },
  argTypes: { diagram: LOCKED, defaultDiagram: LOCKED, words: LOCKED, workflow: LOCKED },
};
export default meta;

type Story = StoryObj<DiagramEditorProps>;

const PEOPLE = { lead: 'Team lead', director: 'Director', accounting: 'Accounting' };
const askWho: WorkflowOptions['settings'] = (chosen, change) =>
  'kind' in chosen && chosen.kind === 'approval' ? (
    <label className={s['field']}>
      Who approves
      <Select
        value={chosen.data['approver'] ?? ''}
        onChange={(event: { currentTarget: { value: string } }) =>
          change({ data: { approver: event.currentTarget.value } })
        }
      >
        {Object.entries(PEOPLE).map(([value, title]) => (
          <option key={value} value={value}>
            {title}
          </option>
        ))}
      </Select>
    </label>
  ) : null;

/** The list has only the steps that the app knows, and the panel asks what the app wants to know of the chosen one. */
export const Approval: Story = {
  args: { workflow: { steps: approvalSteps, settings: askWho } },
  play: inEnglish(chooseApprover),
};

/** The app says which steps a line may join, and what is still wrong: with a sign on the drawing, and in a list whose lines lead there. */
export const Mistakes: Story = {
  args: {
    defaultDiagram: unfinished,
    workflow: { steps: approvalSteps, settings: askWho, joins, check },
  },
  play: inEnglish(goToMistake),
};

/** `DiagramView` shows how far a request is, without the editor. The state is written on the step too, for those who do not tell the colors apart. */
export const Progress: Story = {
  render: () => <DiagramView label="Expenses of June" diagram={expenses} states={progress} />,
};

function Asked() {
  const [step, setStep] = useState<WorkflowStep | undefined>(undefined);
  return (
    <>
      <DiagramView
        label="Expenses of June"
        diagram={expenses}
        states={progress}
        onPress={setStep}
      />
      <p role="status">{step === undefined ? 'Press a step.' : `You pressed: ${step.text}`}</p>
    </>
  );
}
/** With `onPress` each step is a button, and the app gets the step that was pressed: here it writes its name below. */
export const Pressing: Story = {
  render: () => <Asked />,
  play: inEnglish(openStep),
};

const drawField = ({ kind, text }: WorkflowStep) => (
  <label className={`${s['field']} ${s['asked']}`}>
    {text}
    {kind === 'long' && <TextArea rows={3} />}
    {kind === 'number' && <TextField type="number" />}
    {kind === 'text' && <TextField />}
  </label>
);
function Building() {
  const canvas = useCanvas();
  const { chosen, change, remove } = canvas;
  return (
    <div className={s['builder']}>
      <div className={s['column']}>
        {fields.map(({ name, title }) => (
          <StepButton key={name} canvas={canvas} kind={name} className={s['add']}>
            {title}
          </StepButton>
        ))}
      </div>
      <DiagramCanvas
        label="Form for expenses"
        canvas={canvas}
        defaultDiagram={form}
        workflow={{ steps: fields, joins: () => false }}
        content={drawField}
      />
      <div className={s['column']}>
        {chosen === undefined ? (
          'Choose a field to change it.'
        ) : (
          <>
            <div className={s['field']}>
              <span id="question">Question</span>
              <TextField
                aria-labelledby="question"
                value={chosen.text}
                onInput={(event: { currentTarget: { value: string } }) =>
                  change({ text: event.currentTarget.value })
                }
              />
            </div>
            <Button onClick={remove}>Delete</Button>
          </>
        )}
      </div>
    </div>
  );
}
/** `DiagramCanvas` is the drawing alone. Here the buttons, the settings and the fields are all the app's own: press a button, or drag it into the form. */
export const FormBuilding: Story = {
  render: () => <Building />,
  play: inEnglish(addField),
};

/** `FormFields` places the same fields to be filled in. A narrow page gets fewer columns. */
export const FillingIn: Story = {
  render: () => (
    <div className={s['fill']}>
      <FormFields form={formOf(form)}>{drawField}</FormFields>
    </div>
  ),
};
