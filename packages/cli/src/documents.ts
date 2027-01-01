/** Writes documents of a drawing, and renews those that are there. */
import { stat } from 'node:fs/promises';
import { basename, dirname, join, relative, sep } from 'node:path';

import {
  cutFonts,
  DOCUMENT_KINDS,
  documentFrom,
  documentParts,
  drawSvg,
  isDrawnDocument,
  type Diagram,
  type DocumentOptions,
  type DrawnDocument,
} from '@meguri-dev/core';

import { put, textOf, ToldError } from './files';
import { tellDocument } from './telling';

type Language = NonNullable<DocumentOptions['language']>;
const LANGUAGES = ['en', 'ja', 'zh'] as const satisfies readonly Language[];
/** What `--lang` says. */
export function languageIn(name: string | undefined): Language | undefined {
  const found = LANGUAGES.find((one) => one === name);
  if (name !== undefined && found === undefined)
    throw new ToldError(`--lang is one of ${LANGUAGES.join(', ')}`);
  return found;
}

type Wanted = {
  readonly file: string;
  readonly title: string;
  /** The way from the document to the drawing. */
  readonly drawing: string;
  readonly kind: string | undefined;
  readonly language: Language | undefined;
};
type Documented = Omit<DrawnDocument, 'pictures'> & {
  readonly isNew: boolean;
  readonly isChanged: boolean;
  readonly pictures: readonly { readonly file: string; readonly svg: string }[];
};
async function documented(
  diagram: Diagram,
  { file, title, drawing, kind: asked, language }: Wanted,
): Promise<Documented> {
  if (!/\.mdx?$/iu.test(file)) throw new ToldError(`${file}: a document is a .md or .mdx file`);
  const kind = DOCUMENT_KINDS.find((one) => one === asked);
  if (asked !== undefined && kind === undefined)
    throw new ToldError(`--kind is one of ${DOCUMENT_KINDS.join(', ')}`);
  const isThere = await stat(file).then(
    () => true,
    () => false,
  );
  const before = isThere ? await textOf(file) : '';
  if (before.trim() !== '' && !isDrawnDocument(before))
    throw new ToldError(
      `${file} was not made of a drawing, and has no marks to fill. It stays as it is: name another file, or see “meguri guide”`,
    );
  const made = documentFrom(diagram, { name: title, file, drawing, kind, language, before });
  const { diagram: given } = await cutFonts(diagram);
  return {
    ...made,
    isNew: before.trim() === '',
    isChanged: made.text !== before,
    pictures: made.pictures.map(({ page, file: picture }) => ({
      file: picture,
      svg: drawSvg(given, { page, background: '#ffffff' }),
    })),
  };
}

type Asked = {
  /** The file with the drawing. */
  readonly name: string;
  readonly out: string | undefined;
  readonly kind: string | undefined;
  readonly lang: string | undefined;
};
/** Does what `meguri document` was asked for, and says what became of it. */
export async function makeDocument(
  diagram: Diagram,
  { name, out, kind, lang }: Asked,
): Promise<string> {
  const language = languageIn(lang);
  if (out === undefined) {
    const lines = documentParts(diagram, language).map(({ id, says }) => `${id}  ${says}`);
    return lines.join('\n') || 'there is nothing in the drawing';
  }
  const title = basename(name).replace(/(?:\.flow)?\.[a-z]+$/iu, '');
  const made = await documented(diagram, {
    file: out,
    title,
    drawing: relative(dirname(out), name).replaceAll(sep, '/'),
    kind,
    language,
  });
  await Promise.all(made.pictures.map(({ file, svg }) => put(join(dirname(out), file), svg)));
  if (made.isNew || made.isChanged) await put(out, made.text);
  return tellDocument(out, made);
}
