/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What a condition of a flow goes by. */
import { FormField, TextField } from '@najimu/ui/preact';
import type { StepData } from 'meguri/preact';

import { isOver, numbersIn, type Asked } from './flow';
import { OneOf } from './oneOf';
import { CHOOSE, say } from './words';

const [IS, OVER] = ['is', 'over'] as const;
type Props = {
  known: readonly Asked[];
  data: StepData;
  change: (data: Readonly<Record<string, string>>) => void;
};
export function Asking({ known, data, change }: Props) {
  const { field = '' } = data;
  const isNumber = isOver(data);
  const numbers = numbersIn(known);
  const titles = known.map(({ title }) => title);
  return (
    <>
      {titles.length === 0 ? (
        <FormField label={say('Which field', 'どの項目を見るか')}>
          {(control) => (
            <TextField
              {...control}
              placeholder={say('Name of the field', '項目の名前')}
              value={field}
              onInput={(event) => change({ field: event.currentTarget.value })}
            />
          )}
        </FormField>
      ) : (
        <OneOf
          label={say('Which field', 'どの項目を見るか')}
          value={field}
          options={[['', CHOOSE], ...titles.map((title) => [title, title] as const)]}
          onChoose={(title) =>
            change({ field: title, how: numbers.includes(title) ? (data['how'] ?? OVER) : IS })
          }
        />
      )}
      {(titles.length === 0 || field === '' || numbers.includes(field)) && (
        <OneOf
          label={say('How it is compared', 'くらべ方')}
          value={isNumber ? OVER : IS}
          options={[
            [OVER, say('More than a number', 'この数より多い')],
            [IS, say('The same as a value', 'この値と同じ')],
          ]}
          onChoose={(how) => change({ how })}
        />
      )}
      <FormField
        label={
          isNumber
            ? say('Yes for more than', 'これより多ければ「はい」')
            : say('Yes if it is', 'これと同じなら「はい」')
        }
      >
        {(control) =>
          isNumber ? (
            <TextField
              {...control}
              type="number"
              value={data[OVER] ?? ''}
              onInput={(event) => change({ [OVER]: event.currentTarget.value })}
            />
          ) : (
            <TextField
              {...control}
              value={data[IS] ?? ''}
              onInput={(event) => change({ [IS]: event.currentTarget.value })}
            />
          )
        }
      </FormField>
    </>
  );
}
