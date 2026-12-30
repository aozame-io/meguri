/** The documents of a drawing in a folder that the app has open: which one belongs to it, and how it is written there. */
import { cutFonts, drawSvg, type Stage } from '@meguri-dev/core';
import {
  documentFrom,
  documentHead,
  documentParts,
  documentTextIn,
  isDrawnDocument,
  wayBetween,
  type DocumentKind,
  type DrawnDocument,
} from '@meguri-dev/core/later';

import type { DocumentFolder } from './diagramEditorProps';
import type { DiagramWords } from './words';

/** The head of a document stands at its beginning, at most behind a few lines about the page. */
const HEAD = 16_000;
type Diagram = Parameters<typeof documentFrom>[0];
export type DocumentThere = {
  readonly way: string;
  readonly text: string;
  readonly isBusy: boolean;
};
/** The files of Markdown in the folder, and those of them that were made of this drawing. */
export type Around = {
  /** The way to the drawing. */
  readonly drawing: string | undefined;
  readonly ways: ReadonlySet<string>;
  readonly own: ReadonlyMap<DocumentKind, DocumentThere>;
};
type Of = {
  readonly diagram: Diagram;
  readonly name: string;
  readonly folder: DocumentFolder;
  readonly language: DiagramWords['toDocumentLanguage'];
};

const plain = (way: string): string => way.normalize('NFC').toLowerCase();
/** Beside the drawing. The app has a drawing that is in no file: its documents are in the folder itself. */
const wayOf = (name: string, kind: DocumentKind, drawing = ''): string =>
  `${drawing.slice(0, drawing.lastIndexOf('/') + 1)}${name}-${kind}`;
/** These stand in every document of their kind. */
const EVERYWHERE = new Set(['decisions all', 'open all']);

/** Throws when the folder may not be read. */
export async function documentsAround(of: Of): Promise<Around> {
  const { diagram, name, folder, language } = of;
  const { drawing: source, files } = await folder.look();
  const parts = new Set(
    documentParts(diagram)
      .map(({ id }) => id)
      .filter((id) => !EVERYWHERE.has(id)),
  );
  const looked = await Promise.all(
    files.map(async ({ way, file, isBusy }) => {
      const head = documentHead(await file.slice(0, HEAD).text());
      if (head?.kind === undefined) return [];
      const { kind, drawing } = head;
      const isPlain = plain(way).replace(/\.mdx?$/u, '') === plain(wayOf(name, kind, source));
      const isOwn =
        drawing === undefined
          ? // It was downloaded, and put here then
            isPlain && head.parts.some((id) => parts.has(id))
          : source !== undefined && drawing === wayBetween(way, source);
      const rank = Number(isPlain) * 2 + Number(head.language === language);
      return isOwn ? [{ way, file, isBusy, kind, rank }] : [];
    }),
  );
  const read = await Promise.all(
    looked
      .flat()
      // The last of a kind is taken
      .toSorted((a, b) => a.rank - b.rank)
      .map(async ({ way, file, isBusy, kind }) => {
        const text = await documentTextIn(file);
        return text === undefined ? [] : [[kind, { way, text, isBusy }] as const];
      }),
  );
  return {
    drawing: source,
    ways: new Set(files.map(({ way }) => plain(way))),
    own: new Map(read.flat()),
  };
}

/** The way to a file of the folder that somebody chose in a window, which says only its name. */
export async function wayOfChosen(
  folder: DocumentFolder,
  { name, size }: File,
  text: string,
): Promise<Omit<DocumentThere, 'text'> | undefined> {
  const { files } = await folder.look();
  const same = await Promise.all(
    files
      .filter(({ way, file }) => plain(way).split('/').at(-1) === plain(name) && file.size === size)
      .map(async (one) => ((await documentTextIn(one.file)) === text ? [one] : [])),
  );
  const [found, second] = same.flat();
  return found === undefined || second !== undefined
    ? undefined
    : { way: found.way, isBusy: found.isBusy };
}

/** Where a new one goes: no file of another drawing, and none that somebody wrote, is in its way. */
export function freeWay(
  name: string,
  kind: DocumentKind,
  end: string,
  { ways, drawing }: Around,
): string {
  const way = wayOf(name, kind, drawing);
  const all = ['', ...Array.from({ length: ways.size }, (_, i) => `-${String(i + 2)}`)];
  const free = all.find((more) => !ways.has(plain(`${way}${more}.${end}`))) ?? '';
  return `${way}${free}.${end}`;
}

/** The pictures of a document, by their ways from it. */
export async function picturesFor(
  stage: Stage,
  diagram: Diagram,
): Promise<(made: DrawnDocument) => ReadonlyMap<string, string>> {
  const { diagram: given } = await cutFonts(diagram);
  const [formulas, screens] = [stage.editor.formulas(), await stage.screenPictures()];
  return ({ pictures }) =>
    new Map(
      pictures.map(({ page, file }) => [
        file,
        drawSvg(given, { page, formulas, screens, background: '#ffffff' }),
      ]),
    );
}

export type Put = 'refused' | 'other' | { readonly made: DrawnDocument };
type Wanted = {
  readonly way: string;
  /** The way from there to the drawing. */
  readonly drawing: string | undefined;
  readonly kind: DocumentKind;
  /** Whether a document is there that is renewed. */
  readonly isThere: boolean;
};
/** Writes the document into the folder. What somebody wrote into it a moment ago is still in it. */
export async function putDocument(
  { diagram, name, folder, language }: Of,
  { way, drawing, kind, isThere }: Wanted,
  stage: Stage,
): Promise<Put> {
  // The browser asks only right after a press
  if (!(await folder.allow())) return 'refused';
  const draw = await picturesFor(stage, diagram);
  const file = await folder.read(way);
  const before = file && (await documentTextIn(file));
  if (file !== undefined && (before === undefined || !isThere || !isDrawnDocument(before)))
    return 'other';
  const made = documentFrom(diagram, { kind, language, name, file: way, drawing, before });
  const beside = way.slice(0, way.lastIndexOf('/') + 1);
  const files = [...draw(made)].map(([picture, svg]) => [beside + picture, svg] as const);
  // The text comes last: it shows no picture that is not there
  await folder.write(new Map([...files, [way, made.text]]));
  return { made };
}
