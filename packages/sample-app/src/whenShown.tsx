/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** While the row that is open says what, a button of a board is there. */
import { FormField, TextField } from '@najimu/ui/preact';
import type { StepData } from 'meguri/preact';

import { WHENS } from './meant';
import { OneOf } from './oneOf';
import { PRESSER } from './sets';
import { say } from './words';

const VALUE = 'value';
type Props = {
  /** The names of the fields on the board. */
  titles: readonly string[];
  data: StepData;
  onChange: (data: Readonly<Record<string, string | undefined>>) => void;
};
export function WhenShown({ titles, data, onChange }: Props) {
  const names = WHENS.map(([when]) => data[when] ?? '');
  return WHENS.map(([when, whenIs], i) => {
    // Without the first there is no second one
    if (i > 0 && names[i - 1] === '') return null;
    const title = data[when] ?? '';
    const is = data[whenIs] ?? '';
    return (
      <div key={when} className="settings">
        <OneOf
          label={
            i === 0
              ? say('Shown only when this field …', 'この項目の値で、ボタンを出すかを決める')
              : say('And when this field …', 'さらに、この項目の値で決める')
          }
          value={title}
          options={[
            ['', i === 0 ? say('Always shown', 'いつも出す') : say('Nothing else', 'なし')],
            ...[...new Set(title === '' ? titles : [title, ...titles])].map(
              (one) => [one, one] as const,
            ),
          ]}
          onChoose={(next) =>
            onChange({
              [when]: next,
              [whenIs]: next === '' ? undefined : is,
              ...(i === 0 && next === '' && { whenAlso: undefined, whenAlsoIs: undefined }),
            })
          }
        />
        {title !== '' && (
          <OneOf
            label={say(`“${title}” has to be`, `「${title}」がこれのときだけ出す`)}
            value={is === PRESSER ? PRESSER : VALUE}
            options={[
              [VALUE, say('A value', '決まった値')],
              [PRESSER, say('Who uses the app', 'アプリを使っている人')],
            ]}
            onChoose={(next) => onChange({ [whenIs]: next === PRESSER ? PRESSER : '' })}
          />
        )}
        {title !== '' && is !== PRESSER && (
          <FormField label={say('Value', '値')}>
            {(control) => (
              <TextField
                {...control}
                value={is}
                onInput={(event) => onChange({ [whenIs]: event.currentTarget.value })}
              />
            )}
          </FormField>
        )}
      </div>
    );
  });
}
