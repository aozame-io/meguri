import { Button } from '@najimu/ui/react';
import { FormFields, formOf, type Diagram } from 'meguri/react';
import { useState } from 'react';

import { Field } from './Field';
import { say } from './words';

const SCREENS = {
  [say('Phone', 'スマホ')]: 360,
  [say('Tablet', 'タブレット')]: 640,
  [say('Computer', 'パソコン')]: 960,
};
/** The form as it is filled in, on a screen as wide as one likes. */
export function Preview({ form }: { form: Diagram }) {
  const [width, setWidth] = useState(360);
  return (
    <>
      <div className="row">
        {Object.entries(SCREENS).map(([name, wide]) => (
          <Button key={name} aria-pressed={wide === width} onClick={() => setWidth(wide)}>
            {name}
          </Button>
        ))}
        <label className="row">
          <input
            type="range"
            min={280}
            max={960}
            step={10}
            value={width}
            onChange={(event) => setWidth(event.currentTarget.valueAsNumber)}
          />
          {say(`${width} pixels wide`, `幅 ${width}px`)}
        </label>
      </div>
      <div className="screens">
        <div className="screen" style={{ width }}>
          <FormFields form={formOf(form)}>{(field) => <Field field={field} />}</FormFields>
        </div>
      </div>
    </>
  );
}
