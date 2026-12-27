import { Button, FormField, TabPanel, Tabs, TextField } from '@najimu/ui/react';
import { useState } from 'react';

import { FlowBuilder } from './FlowBuilder';
import { FormBuilder } from './FormBuilder';
import type { Kind } from './kinds';
import { Preview } from './Preview';
import { BACK, DELETE, say } from './words';

const PARTS = [
  { id: 'form', title: say('Fields', '入力欄') },
  { id: 'preview', title: say('On each screen', '画面の幅ごとの見え方') },
  { id: 'flow', title: say('Who approves', '承認の流れ') },
] as const;

type Props = {
  kind: Kind;
  onChange: (change: Partial<Kind>) => void;
  onClose: () => void;
  onDelete: () => void;
};
/** A form with its way, to be changed by who uses the app. */
export function Builder({ kind: { name, form, flow }, onChange, onClose, onDelete }: Props) {
  const [part, setPart] = useState<(typeof PARTS)[number]['id']>('form');
  return (
    <>
      <div className="row">
        <FormField label={say('Name', '名前')}>
          {(control) => (
            <TextField
              {...control}
              value={name}
              onChange={(event) => onChange({ name: event.currentTarget.value })}
            />
          )}
        </FormField>
        <Button onClick={onClose}>{BACK}</Button>
        <Button onClick={onDelete}>{DELETE}</Button>
      </div>
      <Tabs
        id="builder"
        label={say('Parts of the form', 'フォームの設定')}
        items={PARTS}
        selected={part}
        onSelect={setPart}
      />
      <TabPanel tabs="builder" selected={part}>
        <div className="page">
          {part === 'form' && (
            <FormBuilder diagram={form} onChange={(next) => onChange({ form: next })} />
          )}
          {part === 'preview' && <Preview form={form} />}
          {part === 'flow' && (
            <FlowBuilder form={form} diagram={flow} onChange={(next) => onChange({ flow: next })} />
          )}
        </div>
      </TabPanel>
    </>
  );
}
