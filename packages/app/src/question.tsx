/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { Button, Dialog, DialogActions } from '@najimu/ui/preact';

import type { Words } from './words';

type QuestionProps = {
  of: Words['discard'];
  cancel: string;
  onCancel: () => void;
  onYes: () => void;
  /** The way on that loses nothing. */
  instead?: string | undefined;
  onInstead?: () => void;
};
/** The window that asks before something is lost. */
export function Question({ of, cancel, onCancel, onYes, instead, onInstead }: QuestionProps) {
  return (
    <Dialog open title={of.title} description={of.text} onClose={onCancel}>
      <DialogActions>
        <Button onClick={onCancel}>{cancel}</Button>
        <Button
          {...(instead === undefined && { tone: 'danger', emphasis: 'strong' })}
          onClick={onYes}
        >
          {of.yes}
        </Button>
        {instead === undefined ? null : (
          <Button emphasis="strong" onClick={onInstead}>
            {instead}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
