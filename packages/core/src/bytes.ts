/** The bytes that a text in base64 stands for. What the browser has for it is a hundred times as quick, but still new. */
export const bytesOf = (base64: string): Uint8Array<ArrayBuffer> =>
  Object.hasOwn(Uint8Array, 'fromBase64')
    ? Uint8Array.fromBase64(base64)
    : Uint8Array.from(atob(base64), (letter) => letter.codePointAt(0) ?? 0);
const PIECE = 0x80_00;
/** The other way round. */
export const base64Of = (bytes: Uint8Array): string =>
  Object.hasOwn(Uint8Array.prototype, 'toBase64')
    ? bytes.toBase64()
    : btoa(
        // A call takes only so many at once
        Array.from({ length: Math.ceil(bytes.length / PIECE) }, (_, i) =>
          String.fromCodePoint(...bytes.subarray(i * PIECE, (i + 1) * PIECE)),
        ).join(''),
      );
