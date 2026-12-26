/** The bytes that a text in base64 stands for. What the browser has for it is a hundred times as quick, but still new. */
export const bytesOf = (base64: string): Uint8Array<ArrayBuffer> =>
  Object.hasOwn(Uint8Array, 'fromBase64')
    ? Uint8Array.fromBase64(base64)
    : Uint8Array.from(atob(base64), (letter) => letter.codePointAt(0) ?? 0);
