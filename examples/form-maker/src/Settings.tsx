/** What is set for the chosen part: what is needed for each at once, the rest behind a press. */
import {
  Button,
  Choice,
  Disclosure,
  FormField,
  Select,
  TextArea,
  TextField,
} from '@najimu/ui/react';
import { formOf, type Canvas, type WorkflowStep } from 'meguri/react';

import { answersOf, asks } from './form';
import { EXTRAS } from './parts';
import { CHOOSE, DELETE, REQUIRED, say } from './words';

type Props = { canvas: Canvas; part: WorkflowStep };

/** A text of the part, by its name in the data. An empty one is taken out of it. */
function Setting({ canvas, part, name, title, type = 'text' }: Props & SettingLook) {
  const value = part.data[name] ?? '';
  const set = (next: string): void =>
    canvas.change({ data: { [name]: next === '' ? undefined : next } });
  return (
    <FormField label={title}>
      {(control) =>
        type === 'lines' ? (
          <TextArea
            {...control}
            rows={4}
            value={value}
            onChange={(event) => canvas.change({ data: { [name]: event.currentTarget.value } })}
          />
        ) : (
          <TextField
            {...control}
            type={type}
            value={value}
            onChange={(event) => set(event.currentTarget.value)}
          />
        )
      }
    </FormField>
  );
}
type SettingLook = { name: string; title: string; type?: 'text' | 'number' | 'date' | 'lines' };

/** Shows the part only after a certain answer to one before it. */
function Condition({ canvas, part }: Props) {
  const diagram = canvas.diagram();
  const { fields } = diagram === undefined ? { fields: [] } : formOf(diagram);
  const before = fields.slice(
    0,
    fields.findIndex(({ id }) => id === part.id),
  );
  const askable = before.filter((one) => answersOf(one).length > 0);
  const { when = '', is = '' } = part.data;
  const from = askable.find(({ id }) => id === when);
  return (
    <>
      <FormField
        label={say('Show it only after an answer to', '出す条件')}
        {...(askable.length === 0 && {
          hint: say(
            'Put a part to choose from before this one.',
            'この項目より前に、選んでもらう項目を置くと使えます。',
          ),
        })}
      >
        {(control) => (
          <Select
            {...control}
            disabled={askable.length === 0 && when === ''}
            value={from === undefined ? '' : when}
            onChange={(event) => {
              const next = askable.find(({ id }) => id === event.currentTarget.value);
              canvas.change({ data: { when: next?.id, is: next && answersOf(next)[0] } });
            }}
          >
            <option value="">{say('Always shown', 'いつも出す')}</option>
            {askable.map(({ id, text }) => (
              <option key={id} value={id}>
                {say(text, `「${text}」の答えで`)}
              </option>
            ))}
          </Select>
        )}
      </FormField>
      {from !== undefined && (
        <FormField label={say('The answer', 'この答えのとき')}>
          {(control) => (
            <Select
              {...control}
              value={answersOf(from).includes(is) ? is : ''}
              onChange={(event) => canvas.change({ data: { is: event.currentTarget.value } })}
            >
              {!answersOf(from).includes(is) && <option value="">{CHOOSE}</option>}
              {answersOf(from).map((option) => (
                <option key={option}>{option}</option>
              ))}
            </Select>
          )}
        </FormField>
      )}
    </>
  );
}

function Width({ canvas, part: { span = 1 } }: Props) {
  const { columns = 1 } = canvas;
  if (columns === 1) return null;
  return (
    <FormField label={say('Width', '横幅')}>
      {(control) => (
        <Select
          {...control}
          value={Math.min(span, columns)}
          onChange={(event) => canvas.change({ span: Number(event.currentTarget.value) })}
        >
          {Array.from({ length: columns }, (_, i) => (
            <option key={i} value={i + 1}>
              {say(`${i + 1} of ${columns} columns`, `${columns} 列のうち ${i + 1} 列分`)}
            </option>
          ))}
        </Select>
      )}
    </FormField>
  );
}

export function Settings({ canvas, part }: Props) {
  const { kind, text, data } = part;
  const own = { canvas, part };
  const isPage = kind === 'page';
  return (
    <>
      <FormField label={asks(part) ? say('Question', '質問') : say('Title', 'タイトル')}>
        {(control) => (
          <TextField
            {...control}
            value={text}
            onChange={(event) => canvas.change({ text: event.currentTarget.value })}
          />
        )}
      </FormField>
      {['list', 'one', 'many'].includes(kind) && (
        <Setting
          {...own}
          name="options"
          type="lines"
          title={say('Choices, one on each line', '選択肢（1 行に 1 つ）')}
        />
      )}
      {asks(part) && (
        <Choice
          type="checkbox"
          checked={data['required'] === 'yes'}
          onChange={(isOn: boolean) =>
            canvas.change({ data: { required: isOn ? 'yes' : undefined } })
          }
        >
          {REQUIRED}
        </Choice>
      )}
      <Disclosure title={say('More settings', '細かい設定')}>
        <div className="stack">
          {!isPage && <Setting {...own} name="hint" title={say('Explanation', '説明')} />}
          {EXTRAS[kind]?.map((extra) => (
            <Setting key={extra.name} {...own} {...extra} />
          ))}
          {!isPage && <Width {...own} />}
          <Condition {...own} />
        </div>
      </Disclosure>
      <div className="row">
        <Button onClick={() => canvas.stage?.commands.duplicate()}>{say('Copy', '複製')}</Button>
        <Button onClick={canvas.remove}>{DELETE}</Button>
      </div>
    </>
  );
}
