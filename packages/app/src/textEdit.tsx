/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { TextArea } from '@najimu/ui/preact';

import { useLayoutEffect, useRef } from '#jsx';

import { canPaint, paintCode, type Paint } from './codePaint';

import s from './files.module.css';

type TextEditProps = {
  name: string;
  text: string;
  /** The one it is colored by. */
  language: string | undefined;
  /** Missing for a text that is only shown. */
  onType: ((text: string) => void) | undefined;
};
/** A page up or down with the caret. The field is as long as its text, so that the browser would only scroll. */
function turnPage(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }): void {
  const { key, currentTarget: field } = event;
  const way = { PageDown: 1, PageUp: -1 }[key];
  const page = field.closest(`.${s['code']}`)?.clientHeight;
  if (way === undefined || page === undefined || event.ctrlKey || event.altKey || event.metaKey)
    return;
  event.preventDefault();
  const { value, selectionStart, selectionEnd, selectionDirection } = field;
  const isBack = selectionDirection === 'backward';
  const [caret, other] = isBack ? [selectionStart, selectionEnd] : [selectionEnd, selectionStart];
  const lines = value.split('\n');
  const above = value.slice(0, caret).split('\n');
  const height = field.clientHeight / lines.length;
  const goal = above.length - 1 + way * Math.max(1, Math.floor(page / height) - 1);
  const line = Math.min(lines.length - 1, Math.max(0, goal));
  const column = Math.min(above.at(-1)?.length ?? 0, lines[line]?.length ?? 0);
  const next = lines.slice(0, line).reduce((sum, { length }) => sum + length + 1, column);
  const from = event.shiftKey ? other : next;
  field.setSelectionRange(
    Math.min(from, next),
    Math.max(from, next),
    next < from ? 'backward' : 'forward',
  );
  field.closest(`.${s['code']}`)?.scrollBy({ top: (line - above.length + 1) * height });
}
/** A text that can be changed. The field keeps what is typed itself, with all that can be undone. */
export function TextEdit({ name, text, language: known, onType }: TextEditProps) {
  const ref = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLPreElement>(null);
  const paintRef = useRef<Paint | undefined>(undefined);
  const language = canPaint() ? known : undefined;
  useLayoutEffect(() => {
    if (language === undefined || !ref.current || !copyRef.current) return undefined;
    const paint = paintCode(ref.current, copyRef.current, language);
    paintRef.current = paint;
    return () => {
      paintRef.current = undefined;
      paint.stop();
    };
  }, [language]);
  // Before the next key: what is typed since would be lost
  useLayoutEffect(() => {
    const field = ref.current?.querySelector('textarea');
    // It is new, or another program has changed the file
    if (field && field.value !== text) field.value = text;
    paintRef.current?.show(text);
  }, [text, language]);
  const isColored = language !== undefined;
  // The same elements with and without colors: the field keeps what can be undone
  return (
    <div ref={ref} className={isColored ? s['code'] : s['edit']}>
      <div className={isColored ? s['sheet'] : s['bare']}>
        <TextArea
          aria-label={name}
          code
          spellcheck={false}
          readOnly={onType === undefined}
          onKeyDown={turnPage}
          onInput={(event: { currentTarget: HTMLTextAreaElement }) => {
            const { value } = event.currentTarget;
            paintRef.current?.show(value);
            onType?.(value);
          }}
        />
        {isColored ? <pre ref={copyRef} aria-hidden="true" /> : null}
      </div>
    </div>
  );
}
