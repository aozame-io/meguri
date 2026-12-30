/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Editor } from '@meguri-dev/core';
import { fontRights, lettersMissing } from '@meguri-dev/core/internal';

import { Muted } from '#najimu-ui';

import type { DiagramWords } from './words';

import s from './panel.module.css';

type FontNotesProps = { editor: Editor; words: DiagramWords; family: string };
/** What is to be known of a font in the drawing: that some of its letters are not there, or that others will not get it. */
export function FontNotes({ editor, words, family }: FontNotesProps) {
  const diagram = editor.diagram();
  const own = (diagram.fonts ?? []).filter((font) => font.family === family);
  const isCut = own.some(({ letters }) => letters !== undefined);
  const isBarred = own.some((font) => fontRights(font) === 'none');
  const lacks = own.map((font) => lettersMissing(diagram, font)).find((letters) => letters !== '');
  return (
    <>
      {isCut ? <Muted>{words.fontIsCut(family)}</Muted> : null}
      {lacks === undefined ? null : (
        <p className={s['said']} role="alert">
          {words.fontLacks(lacks.slice(0, 50))}
        </p>
      )}
      {isBarred ? <Muted>{words.fontIsBarred(family)}</Muted> : null}
    </>
  );
}
