import type { DiagramEditorProps } from 'meguri/preact';

type DocumentFolder = NonNullable<DiagramEditorProps['documentFolder']>;
/** A folder with one drawing, for as long as the page is open. */
export function folderInMemory(): DocumentFolder {
  const texts = new Map<string, string>();
  return {
    look: () =>
      Promise.resolve({
        drawing: 'docs/shop.megu',
        files: [...texts]
          .filter(([way]) => way.endsWith('.md') || way.endsWith('.mdx'))
          .map(([way, text]) => ({ way, file: new Blob([text]), isBusy: false })),
      }),
    allow: () => Promise.resolve(true),
    read(way) {
      const text = texts.get(way);
      return Promise.resolve(text === undefined ? undefined : new Blob([text]));
    },
    write(files) {
      files.forEach((text, way) => {
        texts.set(way, text);
      });
      return Promise.resolve();
    },
  };
}
