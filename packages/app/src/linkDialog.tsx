/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  Button,
  CopyButton,
  Dialog,
  DialogActions,
  FormField,
  Notice,
  TextField,
} from '@najimu/ui/preact';

import { useEffect, useState } from '#jsx';

import { CUT, linkTo, LONGEST, pageOf } from './link';
import type { Session } from './sessionState';
import type { Words } from './words';

type LinkDialogProps = { name: string | undefined; words: Words; session: Session };

/** Makes a link with the drawing in it, or says why a file is better. */
export function LinkDialog({ name, words, session }: LinkDialogProps) {
  const [link, setLink] = useState<string | undefined>(undefined);
  useEffect(() => {
    const make = async (): Promise<void> => {
      setLink(await linkTo(pageOf(location), { text: session.text(), name }));
    };
    void make();
  }, [session, name]);
  const isTooLong = link !== undefined && link.length > LONGEST;
  const close = (): void => session.lay(undefined);
  return (
    <Dialog
      open
      title={words.link}
      description={isTooLong ? undefined : words.aboutLink}
      onClose={close}
    >
      {isTooLong ? <Notice>{words.tooLong}</Notice> : null}
      {link === undefined || isTooLong ? null : (
        <>
          <FormField label={words.linkField}>
            {(control) => (
              <TextField
                {...control}
                readOnly
                value={link}
                onFocus={(event: { currentTarget: HTMLInputElement }) =>
                  event.currentTarget.select()
                }
              />
            )}
          </FormField>
          <CopyButton text={link} label={words.copyLink} copiedLabel={words.copied} />
        </>
      )}
      {link !== undefined && !isTooLong && link.length > CUT ? (
        <Notice tone="warning">{words.longLink}</Notice>
      ) : null}
      <DialogActions>
        <Button onClick={close}>{words.close}</Button>
        {isTooLong ? (
          <Button
            emphasis="strong"
            onClick={() => {
              close();
              void session.saveAs();
            }}
          >
            {words.saveFile}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}
