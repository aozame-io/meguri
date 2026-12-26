/** @jsxImportSource #jsx */
import { Select } from '@najimu/ui/preact';
import type { Meta, StoryObj } from '@soroe/soroe';
import {
  DiagramEditor,
  DiagramView,
  type DiagramEditorProps,
  type WorkflowOptions,
} from 'meguri/preact';

import { inEnglish } from '../texts/language';
import { chooseApprover, goToMistake } from './diagramWorkflow';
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
