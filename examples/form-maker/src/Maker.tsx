/** The page where a form is made: the parts on one side, what is set for the chosen one on the other. */
import { FileTextIcon } from '@najimu/icons/react';
import { FormField, MenuItem, Select } from '@najimu/ui/react';
import {
  DiagramCanvas,
  StepButton,
  useCanvas,
  type Canvas,
  type Diagram,
  type WorkflowRules,
  type WorkflowStep,
} from 'meguri/react';
import type { ReactNode } from 'react';

import { ChosenBar, More, Undoing } from './bars';
import { problemsOf } from './form';
import { ICONS } from './icons';
import { Part } from './Part';
import { GROUPS, PARTS } from './parts';
import { Settings } from './Settings';
import { TEMPLATES } from './templates';
import { CANVAS_WORDS, say } from './words';

const workflow: WorkflowRules = {
  steps: PARTS,
  // Nothing in a form is joined by lines
  joins: () => false,
  check: ({ steps }) => problemsOf(steps),
};

type Props = {
  diagram: Diagram;
  onChange: (diagram: Diagram) => void;
  /** What stands before the buttons. */
  children: ReactNode;
};
function Bar({ canvas, children }: Pick<Props, 'children'> & { canvas: Canvas }) {
  const { stage } = canvas;
  return (
    <div className="bar">
      {children}
      <div className="tools">
        <Undoing canvas={canvas} />
        <More label={say('Begin with…', 'ひな形から作る')}>
          {TEMPLATES.map(({ id, title, make }) => (
            <MenuItem
              key={id}
              title={say(`Begin with “${title}”`, `ひな形「${title}」から作る`)}
              icon={<FileTextIcon />}
              onClick={() => {
                // An edit as any other, so it can be undone
                stage?.editor.editAll(make);
                stage?.commands.fit();
              }}
            />
          ))}
        </More>
      </div>
    </div>
  );
}

function Side({ canvas }: { canvas: Canvas }) {
  const { chosen, problems, choose, columns = 1, changeColumns } = canvas;
  if (chosen !== undefined && 'kind' in chosen)
    return (
      <>
        <ChosenBar
          canvas={canvas}
          title={PARTS.find(({ name }) => name === chosen.kind)?.title ?? ''}
        />
        {problems
          .filter(({ on }) => on === chosen.id)
          .map(({ text }) => (
            <p key={text} className="wrong">
              {text}
            </p>
          ))}
        <Settings key={chosen.id} canvas={canvas} part={chosen} />
      </>
    );
  return (
    <>
      <h2>{say('The form', 'フォーム')}</h2>
      <FormField label={say('Columns', '列の数')}>
        {(control) => (
          <Select
            {...control}
            value={columns}
            onChange={(event) => changeColumns(Number(event.currentTarget.value))}
          >
            {[1, 2, 3, 4].map((count) => (
              <option key={count}>{count}</option>
            ))}
          </Select>
        )}
      </FormField>
      <p className="soft">
        {say(
          'Press a part to add it, or drag it. With a finger, hold it first.',
          'パーツを押すかドラッグすると足せます。指では、長押ししてからドラッグします。',
        )}
      </p>
      {problems.map(({ on, text }) => (
        <button
          key={`${on ?? ''} ${text}`}
          type="button"
          className="wrong"
          onClick={() => choose(on)}
        >
          {text}
        </button>
      ))}
    </>
  );
}

const Drawn = ({ part }: { part: WorkflowStep }) => (
  <div className="asked">
    {part.kind === 'page' ? (
      <p className="turn">
        {say('Next page', '次のページ')}: {part.text}
      </p>
    ) : (
      <Part part={part} />
    )}
    {part.data['when'] !== undefined && (
      <p className="soft">{say('Shown only after an answer', '答えによって出す')}</p>
    )}
  </div>
);

export function Maker({ diagram, onChange, children }: Props) {
  const canvas = useCanvas();
  return (
    <>
      <Bar canvas={canvas}>{children}</Bar>
      <div className="maker">
        <div className="parts">
          {GROUPS.map(({ title, parts }) => (
            <div key={title} className="group" role="group" aria-label={title}>
              <span className="group-title">{title}</span>
              {parts.map((part) => (
                <StepButton key={part.name} canvas={canvas} kind={part.name} className="new">
                  {ICONS[part.name]}
                  {part.title}
                </StepButton>
              ))}
            </div>
          ))}
        </div>
        <DiagramCanvas
          label={say('The form', 'フォーム')}
          words={CANVAS_WORDS}
          canvas={canvas}
          diagram={diagram}
          onChange={onChange}
          workflow={workflow}
          content={(part) => <Drawn part={part} />}
        />
        <div className="side">
          <Side canvas={canvas} />
        </div>
      </div>
    </>
  );
}
