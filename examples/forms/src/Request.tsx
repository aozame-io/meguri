import { Button } from '@najimu/ui/react';
import { FormFields, formOf, workflowOf } from 'meguri/react';

import { Field } from './Field';
import { rulesFor, type Answers } from './flow';
import type { Kind } from './kinds';
import { BACK, say } from './words';

type Props = { kind: Kind; onSend: (answers: Answers) => void; onClose: () => void };
/** The page to fill in. Its columns go by the room that there is. */
export function Request({ kind: { name, form, flow }, onSend, onClose }: Props) {
  const asked = formOf(form);
  const [problem] = rulesFor(form).check?.(workflowOf(flow)) ?? [];
  return (
    <>
      <h2>{name}</h2>
      {problem === undefined ? (
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const answers = asked.fields.map(({ id }) => [id, String(data.get(id) ?? '')]);
            onSend(Object.fromEntries(answers));
          }}
        >
          <FormFields form={asked}>{(field) => <Field field={field} />}</FormFields>
          <div className="row">
            <Button type="submit" tone="primary">
              {say('Send', '申請する')}
            </Button>
            <Button onClick={onClose}>{BACK}</Button>
          </div>
        </form>
      ) : (
        <>
          <p>
            {say('The flow is not ready:', '承認の流れがまだできていません:')} {problem.text}
          </p>
          <div>
            <Button onClick={onClose}>{BACK}</Button>
          </div>
        </>
      )}
    </>
  );
}
