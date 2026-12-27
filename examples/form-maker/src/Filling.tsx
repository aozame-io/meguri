/** The page where a form is filled in, one page of it after the other. */
import { Button, Steps } from '@najimu/ui/react';
import { FormFields, formOf, type Diagram } from 'meguri/react';
import { useRef, useState } from 'react';

import { errorOf, pagesOf, shownOf, type Answers } from './form';
import { Part } from './Part';
import { BACK, say } from './words';

type Props = {
  form: Diagram;
  answers: Answers;
  onAnswers: (answers: Answers) => void;
  /** With the answers to what was asked in the end. */
  onSave: (answers: Answers) => void;
  /** Leaves one that was saved as it was. */
  onLeave: (() => void) | undefined;
};
export function Filling({ form, answers, onAnswers, onSave, onLeave }: Props) {
  const [at, setAt] = useState('');
  const [isChecked, setChecked] = useState(false);
  const pageRef = useRef<HTMLFormElement>(null);
  const { columns, fields } = formOf(form);
  const shown = shownOf(fields, answers);
  const pages = pagesOf(shown);
  const place = Math.max(
    0,
    pages.findIndex(({ id }) => id === at),
  );
  const page = pages[place];
  if (page === undefined)
    return (
      <p className="soft">
        {say('There is nothing in the form yet.', 'フォームに、まだ何もありません。')}
      </p>
    );
  const wrongIn = (all: typeof page.fields): string[] =>
    all.filter((part) => errorOf(part, answers[part.id]) !== undefined).map(({ id }) => id);
  const go = (to: string, isWrong = false): void => {
    setAt(to);
    setChecked(isWrong);
    pageRef.current?.scrollIntoView({ block: 'nearest' });
  };
  const next = (): void => {
    const [wrong] = wrongIn(page.fields);
    if (wrong !== undefined) {
      setChecked(true);
      pageRef.current?.querySelector<HTMLElement>(`[name="${CSS.escape(wrong)}"]`)?.focus();
      return;
    }
    const following = pages[place + 1];
    if (following !== undefined) {
      go(following.id);
      return;
    }
    // An answer on a page of before may have been changed since
    const left = pages.find((one) => wrongIn(one.fields).length > 0);
    if (left === undefined)
      onSave(
        Object.fromEntries(shown.flatMap(({ id }) => (answers[id] ? [[id, answers[id]]] : []))),
      );
    else go(left.id, true);
  };
  return (
    <form
      ref={pageRef}
      className="paper"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        next();
      }}
    >
      {pages.length > 1 && (
        <Steps
          label={say('Pages', 'ページ')}
          items={pages.map(({ id, title }, i) => ({
            id,
            title: title === '' ? say(`Page ${i + 1}`, `${i + 1} ページ目`) : title,
          }))}
          current={page.id}
          onSelect={(id) => go(id)}
        />
      )}
      <FormFields form={{ columns, fields: page.fields }}>
        {(part) => (
          <Part
            part={part}
            answer={answers[part.id]}
            error={isChecked ? errorOf(part, answers[part.id]) : undefined}
            onAnswer={(answer) => onAnswers({ ...answers, [part.id]: answer })}
          />
        )}
      </FormFields>
      <div className="ends">
        {onLeave !== undefined && (
          <Button quiet onClick={onLeave}>
            {say('Cancel', 'やめる')}
          </Button>
        )}
        {place > 0 && (
          <Button quiet onClick={() => go(pages[place - 1]?.id ?? '')}>
            {BACK}
          </Button>
        )}
        <Button type="submit" tone="primary">
          {place === pages.length - 1 ? say('Save', '保存') : say('Next', '次へ')}
        </Button>
      </div>
    </form>
  );
}
