/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { DiagramEditorProps } from './diagramEditorProps';

import s from './diagram.module.css';

type BarHeadProps = { props: Pick<DiagramEditorProps, 'barStart' | 'barEnd'>; isShown: boolean };
/** A line of its own for what the app puts into the bar, where the bar has no room for it. */
export function BarHead({ props: { barStart, barEnd }, isShown }: BarHeadProps) {
  if (!isShown || (barStart === undefined && barEnd === undefined)) return null;
  return (
    <div className={s['bar']}>
      {barStart}
      <span className={s['space']} />
      {barEnd}
    </div>
  );
}
