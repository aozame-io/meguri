/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** Asks what a board is for. Any word does, and those that others have are offered. */
import { Button, Dialog, FormField, Muted, Stack, TextField } from '@najimu/ui/preact';
import { useId, useState } from 'preact/hooks';

import { FORM, KIND_NAME } from './appTables';
import type { Kept } from './useKept';
import { say } from './words';

type Props = {
  kept: Pick<Kept, 'boards' | 'changeBoard'>;
  /** The board. */
  id: string;
  onClose: () => void;
};
export function BoardKind({ kept: { boards, changeBoard }, id, onClose }: Props) {
  const { [id]: board } = boards;
  const [text, setText] = useState(board?.kind ?? '');
  const known = useId();
  if (board === undefined) return null;
  const { kind: _before, ...rest } = board;
  const kind = text.trim();
  const kinds = new Set([FORM, ...Object.values(boards).flatMap((one) => one.kind ?? [])]);
  return (
    <Dialog
      open
      title={say(`Kind of “${board.name}”`, `「${board.name}」の種類`)}
      onClose={onClose}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          changeBoard(id, kind === '' ? rest : { ...rest, kind });
          onClose();
        }}
      >
        <Stack>
          <Muted>
            {say(
              `Boards can be listed by their kind. “For you” lists those of the kind “${FORM}”.`,
              `ボードの一覧を、種類で絞り込めます。「マイページ」には、種類が「${FORM}」のボードが並びます。`,
            )}
          </Muted>
          <FormField label={KIND_NAME}>
            {(control) => (
              <TextField
                {...control}
                value={text}
                list={known}
                onInput={(event) => setText(event.currentTarget.value)}
              />
            )}
          </FormField>
          <datalist id={known}>
            {[...kinds].map((one) => (
              <option key={one} value={one}>
                {one}
              </option>
            ))}
          </datalist>
          <div className="does">
            <Button onClick={onClose}>{say('Cancel', 'キャンセル')}</Button>
            <Button tone="primary" type="submit">
              {say('Save', '保存')}
            </Button>
          </div>
        </Stack>
      </form>
    </Dialog>
  );
}
