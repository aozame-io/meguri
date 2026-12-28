/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The JavaScript of a migration: `up` goes there, `down` comes back. */
import { CodeIcon } from '@najimu/icons/preact';
import { Button, ConfirmDialog, FormField, Stack, TextArea } from '@najimu/ui/preact';
import type { Diagram } from 'meguri/preact';
import { useId } from 'preact/hooks';

import { templateFor } from './template';
import { DOWN, hasDown, UP, type Way } from './trial';
import { say } from './words';

type Props = {
  /** Which of both runs here. */
  name: Way;
  now: Diagram;
  next: Diagram;
  code: string | undefined;
  /** What is there already when somebody begins to write. */
  begun?: string | undefined;
  onCode: (code?: string) => void;
  /** When somebody has written it, and goes on. */
  onDone?: ((code?: string) => void) | undefined;
};
const joined = (...parts: readonly string[]): string =>
  parts
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .join('\n\n')
    .concat('\n');

export function Code({ name, now, next, code, begun = '', onCode, onDone }: Props) {
  const leaving = useId();
  const change = (text?: string): void => {
    onCode(text);
    onDone?.(text);
  };
  if (code === undefined)
    return (
      // Another element than below, or the same press would open what that button opens
      <div key="begin">
        <Button onClick={() => change(joined(begun, templateFor(name, now, next)))}>
          <CodeIcon />
          {name === UP
            ? say('Move the data with JavaScript', 'JavaScript でデータを移す')
            : say('Write the way back in JavaScript', 'JavaScript で戻し方を書く')}
        </Button>
      </div>
    );
  return (
    <>
      <FormField
        label={say('JavaScript that moves the data', 'データを移す JavaScript')}
        hint={say(
          'It runs apart from this page: it cannot reach the network or what is kept here. It is stopped after 5 seconds.',
          'このページとは切り離して動きます。通信や、ほかのデータには触れません。5 秒で終わらないと止まります。',
        )}
      >
        {(control) => (
          <TextArea
            {...control}
            className="code"
            rows={16}
            wrap="off"
            spellcheck={false}
            autoCapitalize="off"
            autoComplete="off"
            value={code}
            onInput={({ currentTarget: { value } }) => onCode(value)}
            onBlur={() => onDone?.(code)}
          />
        )}
      </FormField>
      <Stack key="leave" row gap="s">
        {name === UP && !hasDown(code) && (
          <Button onClick={() => change(joined(code, templateFor(DOWN, next, now)))}>
            {say('Write the way back too', '戻し方も書く')}
          </Button>
        )}
        <Button quiet opens={leaving}>
          {say('Go without JavaScript', 'JavaScript を使わない')}
        </Button>
      </Stack>
      <ConfirmDialog
        id={leaving}
        title={say('Take the code away?', '書いたコードを消しますか？')}
        description={say('It cannot be undone.', '元に戻せません。')}
        confirmLabel={say('Take it away', '消す')}
        tone="danger"
        onConfirm={() => change()}
      />
    </>
  );
}
