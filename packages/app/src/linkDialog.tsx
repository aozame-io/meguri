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

import { useLayoutEffect, useState } from '#jsx';

import { CUT, linkTo, LONGEST, pageOf } from './link';
import type { Given } from './past';
import type { Session } from './sessionState';
import type { Words } from './words';

import s from './app.module.css';

/** Safari only lets a page do this right after a press, so it gets the promise of the link. `false` where that is not allowed. */
async function copied(link: Promise<string>): Promise<boolean> {
  const make = async (): Promise<Blob> => {
    const made = await link;
    if (made.length > LONGEST) throw new Error('too long');
    return new Blob([made], { type: 'text/plain' });
  };
  const text = make();
  // Where there is no clipboard, nobody else waits for it
  void Promise.allSettled([text]);
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })]);
    return true;
  } catch {
    return false;
  }
}
/** Where a finger is what points, the system has a sheet with the other apps. */
const hasSheet = (): boolean => 'share' in navigator && matchMedia('(pointer: coarse)').matches;
async function send(url: string): Promise<void> {
  try {
    await navigator.share({ url });
  } catch {
    // The reader closed the sheet, and the link is still there
  }
}

const NO_FONTS = { whole: [], left: [] };
type LinkDialogProps = { name: string | undefined; words: Words; session: Session };

/** Makes a link with the drawing in it and copies it at once, or says why a file is better. */
export function LinkDialog({ name, words, session }: LinkDialogProps) {
  const [link, setLink] = useState<string | undefined>(undefined);
  const [isCopied, setIsCopied] = useState(false);
  const [fonts, setFonts] = useState<Pick<Given, 'whole' | 'left'>>(NO_FONTS);
  // Not after the next picture: the press would be over for Safari
  useLayoutEffect(() => {
    const make = async (): Promise<void> => {
      const given = session.given();
      const linked = async (): Promise<string> => {
        const { text } = await given;
        return linkTo(pageOf(location), { text, name });
      };
      const made = linked();
      const copying = copied(made);
      setFonts(await given);
      setLink(await made);
      setIsCopied(await copying);
    };
    void make();
  }, [session, name]);
  const isTooLong = link !== undefined && link.length > LONGEST;
  const close = (): void => session.lay(undefined);
  return (
    <Dialog
      open
      title={isCopied ? words.linkCopied : words.link}
      description={isTooLong ? undefined : words.aboutLink}
      onClose={close}
    >
      {isTooLong ? (
        <Notice>
          {fonts.whole.length === 0 ? words.tooLong : words.fontsTooLong(fonts.whole.join(', '))}
        </Notice>
      ) : null}
      {fonts.left.length === 0 ? null : (
        <Notice tone="warning">{words.fontsLeft(fonts.left.join(', '))}</Notice>
      )}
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
          <div className={s['ways']}>
            {hasSheet() ? (
              <Button emphasis="strong" onClick={() => void send(link)}>
                {words.sendLink}
              </Button>
            ) : null}
            <CopyButton text={link} label={words.copyLink} copiedLabel={words.copied} />
          </div>
        </>
      )}
      {link !== undefined && !isTooLong && link.length > CUT ? (
        <Notice tone="warning">{words.longLink}</Notice>
      ) : null}
      <DialogActions>
        <Button onClick={close}>{words.close}</Button>
        <Button
          {...(isTooLong && { emphasis: 'strong' })}
          onClick={() => {
            close();
            void session.saveAs();
          }}
        >
          {words.saveFile}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
