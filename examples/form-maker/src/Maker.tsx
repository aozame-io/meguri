/** The page where a form is made: the parts on one side, what is set for the chosen one on the other. */
import { Button, Select } from '@najimu/ui/react';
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

import { problemsOf } from './form';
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
  const { undo, redo, canUndo, canRedo, columns = 1, changeColumns, stage } = canvas;
  return (
    <div className="row">
      {children}
      <Button disabled={!canUndo} onClick={undo}>
        {say('Undo', '元に戻す')}
      </Button>
      <Button disabled={!canRedo} onClick={redo}>
        {say('Redo', 'やり直す')}
      </Button>
      <label className="row">
        {say('Columns', '列の数')}
        <Select
          value={columns}
          onChange={(event) => changeColumns(Number(event.currentTarget.value))}
        >
          {[1, 2, 3, 4].map((count) => (
            <option key={count}>{count}</option>
          ))}
        </Select>
      </label>
      <Select
        aria-label={say('Begin with', 'ひな形')}
        value=""
        onChange={(event) => {
          const found = TEMPLATES.find(({ id }) => id === event.currentTarget.value);
          if (found === undefined) return;
          // An edit as any other, so it can be undone
          stage?.editor.editAll(() => found.make());
          stage?.commands.fit();
        }}
      >
        <option value="">{say('Begin with…', 'ひな形から作る…')}</option>
        {TEMPLATES.map(({ id, title }) => (
          <option key={id} value={id}>
            {title}
          </option>
        ))}
      </Select>
    </div>
  );
}

function Side({ canvas }: { canvas: Canvas }) {
  const { chosen, problems, choose } = canvas;
  if (chosen !== undefined && 'kind' in chosen)
    return (
      <>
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
      <p className="soft">
        {say(
          'Drag a part onto the form, or press it. Press a part of the form to change it. With a finger, hold it first to drag it.',
          'パーツをフォームへドラッグするか、押して足します。フォームの中のパーツを押すと、設定を変えられます。指では、長押ししてからドラッグします。',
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
              <span className="soft">{title}</span>
              {parts.map((part) => (
                <StepButton key={part.name} canvas={canvas} kind={part.name} className="new">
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
