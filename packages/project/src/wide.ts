/** Letters as somebody types them in Japan: wide ones, and the signs that a keyboard gives there for a hyphen. */

export const narrow = (text: string): string =>
  text.normalize('NFKC').replaceAll(/(?<=[A-Za-z\d])[‐‑‒–—―−ー](?=\d)/gu, '-');
