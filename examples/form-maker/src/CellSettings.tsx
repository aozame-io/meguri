/** What is set for the chosen cell of the sheet. */
import { Choice, FormField, Select, TextField } from '@najimu/ui/react';
import type { Canvas, WorkflowStep } from 'meguri/react';

import { answersOf } from './form';
import { say } from './words';

type PickProps = {
  canvas: Canvas;
  cell: WorkflowStep;
  name: string;
  title: string;
  options: Readonly<Record<string, string>>;
};
function Pick({ canvas, cell, name, title, options }: PickProps) {
  return (
    <FormField label={title}>
      {(control) => (
        <Select
          {...control}
          value={cell.data[name] ?? ''}
          onChange={(event) =>
            canvas.change({ data: { [name]: event.currentTarget.value || undefined } })
          }
        >
          {Object.entries(options).map(([value, words]) => (
            <option key={value} value={value}>
              {words}
            </option>
          ))}
        </Select>
      )}
    </FormField>
  );
}

const LABELS = {
  left: say('On the left', '左'),
  top: say('Above', '上'),
  none: say('None', 'なし'),
};
const FRAMES = {
  box: say('All around', '四角'),
  line: say('Below', '下線'),
  none: say('None', 'なし'),
};
const SIDES = { '': say('Left', '左'), center: say('Middle', '中央'), right: say('Right', '右') };

type Props = { canvas: Canvas; cell: WorkflowStep; part: WorkflowStep | undefined };
export function CellSettings({ canvas, cell, part }: Props) {
  const own = { canvas, cell };
  const { kind, text, data } = cell;
  return (
    <>
      <FormField label={kind === 'words' ? say('Words', '文字') : say('Label', '見出し')}>
        {(control) => (
          <TextField
            {...control}
            value={text}
            onChange={(event) => canvas.change({ text: event.currentTarget.value })}
          />
        )}
      </FormField>
      {kind !== 'words' && (
        <Pick
          {...own}
          name="head"
          title={say('Where the label is', '見出しの場所')}
          options={LABELS}
        />
      )}
      <Pick {...own} name="frame" title={say('Lines', '罫線')} options={FRAMES} />
      <Pick {...own} name="align" title={say('Words stand', '文字の寄せ')} options={SIDES} />
      <FormField label={say('Size of the letters', '文字の大きさ')}>
        {(control) => (
          <TextField
            {...control}
            type="number"
            min={7}
            max={72}
            value={data['size'] ?? '14'}
            onChange={(event) => canvas.change({ data: { size: event.currentTarget.value } })}
          />
        )}
      </FormField>
      <Choice
        type="checkbox"
        checked={data['bold'] === 'yes'}
        onChange={(isOn: boolean) => canvas.change({ data: { bold: isOn ? 'yes' : undefined } })}
      >
        {say('Bold', '太字')}
      </Choice>
      {part !== undefined && answersOf(part).length > 0 && (
        <Choice
          type="checkbox"
          checked={data['list'] === 'yes'}
          onChange={(isOn: boolean) => canvas.change({ data: { list: isOn ? 'yes' : undefined } })}
        >
          {say('All choices, with a mark (☑)', '選択肢を全部出して印を付ける（☑）')}
        </Choice>
      )}
    </>
  );
}
