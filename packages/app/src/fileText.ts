/** The text in a file. */
export type Told = { readonly text: string; readonly isCut: boolean };

/** So much of a file is shown at most: a page with more of it is slow. */
const MOST = 1_000_000;

/** Nothing when it is no text. An old one in Japanese is one too. */
export async function textIn(file: File): Promise<Told | undefined> {
  const bytes = new Uint8Array(await file.slice(0, MOST).arrayBuffer());
  const isCut = file.size > MOST;
  if (bytes.includes(0)) return undefined;
  const read = ['utf8', 'shift_jis'].flatMap((name) => {
    try {
      // The last letter of a part can be cut in two
      return [new TextDecoder(name, { fatal: true }).decode(bytes, { stream: isCut })];
    } catch {
      return [];
    }
  });
  const [text] = read;
  return text === undefined ? undefined : { text, isCut };
}
