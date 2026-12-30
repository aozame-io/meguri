/** What build.ts puts into the tool: made small, and as text. */
import { promisify } from 'node:util';
import { brotliDecompress } from 'node:zlib';

declare const RESVG: string;
declare const PAGE: string;

const unpacked = async (text: string): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await promisify(brotliDecompress)(Buffer.from(text, 'base64')));

/** The page of `packages/page` that shows a drawing, with none in it. It is there only once the tool is built. */
export const emptyPage = async (): Promise<string> =>
  new TextDecoder().decode(await unpacked(PAGE));
/** The program that draws PNG files. From the sources it is read from where it is installed. */
export async function resvgProgram(): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof RESVG === 'string') return unpacked(RESVG);
  const { readFile } = await import('node:fs/promises');
  return new Uint8Array(
    await readFile(new URL(import.meta.resolve('@resvg/resvg-wasm/index_bg.wasm'))),
  );
}
