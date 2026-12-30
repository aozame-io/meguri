/** Texts made small, to keep them or to put them into a link. What is damaged or cut off does not come out again. */
const through = (
  bytes: Blob,
  by: CompressionStream | DecompressionStream,
): ReadableStream<Uint8Array<ArrayBuffer>> => bytes.stream().pipeThrough(by);

export const packed = (text: string): Promise<ArrayBuffer> =>
  new Response(through(new Blob([text]), new CompressionStream('gzip'))).arrayBuffer();

/** `most` is for what comes from somebody else: a few bytes can stand for so many that the browser has no room for them. */
export async function unpacked(bytes: ArrayBuffer, most = Infinity): Promise<string> {
  const reader = through(new Blob([bytes]), new DecompressionStream('gzip')).getReader();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  let next = await reader.read();
  // oxlint-disable-next-line no-restricted-syntax -- one part after the other, and it stops at the one that is too much
  while (!next.done) {
    size += next.value.byteLength;
    if (size > most) {
      void reader.cancel();
      throw new RangeError('too large');
    }
    parts.push(next.value);
    // oxlint-disable-next-line no-await-in-loop -- the next one is there only after this one
    next = await reader.read();
  }
  return new Blob(parts).text();
}
