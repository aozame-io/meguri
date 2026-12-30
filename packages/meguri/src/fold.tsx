/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Editor } from '@meguri-dev/core';

import { useLayoutEffect, useRef, useState, type ReactNode } from '#jsx';
import { Disclosure } from '#najimu-ui';

import { restIf } from './rest';

import s from './panel.module.css';

/** What a person has opened by hand: it is open for what is chosen next too. */
const opened = new WeakMap<Editor, Set<string>>();

type FoldProps = {
  editor: Editor;
  title: string;
  /** Whether something in it is not as usual, which has to be seen at once. */
  isSet: boolean;
  /** It is for what is chosen, and not one of many that could be set: it always shows. */
  isNear?: boolean;
  /** 4 for one in a part that has a title of its own. */
  level?: 3 | 4;
  children: ReactNode;
};
function OneFold({ editor, title, isSet, isNear = false, level = 3, children }: FoldProps) {
  const ref = useRef<HTMLDivElement>(null);
  // oxlint-disable-next-line react/hook-use-state -- only how it starts: the browser opens and closes it
  const [isOpen] = useState(isSet || opened.get(editor)?.has(title) === true);
  // While one thing is worked on, nothing goes away by itself
  const [wasSet, setWasSet] = useState(isOpen);
  useLayoutEffect(() => {
    if (isSet) setWasSet(true);
    // Also what is set later, from the drawing or a menu
    const details = ref.current?.querySelector('details');
    if (details && isSet) details.open = true;
  }, [isSet]);
  useLayoutEffect(() => {
    const summary = ref.current?.querySelector('summary');
    const press = (): void => {
      const all = opened.get(editor) ?? new Set();
      // The browser turns it after this
      if (summary?.closest('details')?.open === true) all.delete(title);
      else all.add(title);
      opened.set(editor, all);
    };
    summary?.addEventListener('click', press);
    return () => summary?.removeEventListener('click', press);
  }, [editor, title]);
  return (
    <div ref={ref} {...restIf(level === 3 && !isNear && !isSet && !wasSet)}>
      <Disclosure title={title} level={level} open={isOpen}>
        <div className={s['inside']}>{children}</div>
      </Disclosure>
    </div>
  );
}

/** Each set of chosen things has a name of its own. Of very many it is long, and every fold of the panel asks for it. */
const keys = new WeakMap<readonly string[], string>();
function keyOf(selection: readonly string[]): string {
  const key = keys.get(selection) ?? selection.join(' ');
  keys.set(selection, key);
  return key;
}

/** Rows of the format panel that few need: closed until asked for, or where the chosen things have some of it. */
export function Fold(props: FoldProps) {
  // Another choice begins anew, at once and not in a slow motion. While one thing is worked on nothing closes by itself
  return <OneFold key={keyOf(props.editor.selection())} {...props} />;
}
