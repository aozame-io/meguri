/** Files that come from the reader and go back. */

/**
 * An iPhone or an iPad, in any browser: only there a page can ask whether it was opened from the Home Screen. The iPad
 * says otherwise that it is a Mac.
 */
const isAppleTouch = (): boolean => 'standalone' in navigator && navigator.maxTouchPoints > 1;

const PICTURES = new Set(['image/png', 'image/jpeg', 'image/gif']);
/** `undefined` where the sheet cannot be shown, else whether the file went somewhere. */
async function shared(file: Blob, name: string): Promise<boolean | undefined> {
  // “Save Image” is there for a picture. Any other kind keeps the end of its name only while nobody knows it
  const type = PICTURES.has(file.type) ? file.type : 'application/octet-stream';
  const files = [new File([file], name, { type })];
  try {
    if (!navigator.canShare({ files })) return undefined;
    await navigator.share({ files });
    return true;
  } catch (error) {
    return error instanceof DOMException && error.name === 'AbortError' ? false : undefined;
  }
}

function pressLink(file: Blob, name: string, page: Document): void {
  const url = URL.createObjectURL(file);
  const link = page.createElement('a');
  link.href = url;
  link.download = name;
  link.hidden = true;
  page.body.append(link);
  link.click();
  link.remove();
  // The browser has taken the address by the time the click returns; Safari wants a moment more
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}

/**
 * Hands a file to the reader: as a download, and on an iPhone or an iPad with the sheet that has “Save to Files”. An app
 * on the Home Screen there cannot download. Call it right after a press. `false` when the reader closed the sheet.
 */
export async function saveFile(
  file: Blob,
  name: string,
  page: Document = document,
): Promise<boolean> {
  const done = isAppleTouch() ? await shared(file, name) : undefined;
  if (done !== undefined) return done;
  pressLink(file, name, page);
  return true;
}
/** Hands a text to the reader as a file. */
export const saveText = (text: string, name: string, type: string): Promise<boolean> =>
  saveFile(new Blob([text], { type }), name);

/** Lets the reader choose a file. An iPhone does not know our kinds of files, and lets nobody choose one of those. */
export function askFile(field: HTMLInputElement | null): void {
  if (isAppleTouch()) field?.removeAttribute('accept');
  field?.click();
}
