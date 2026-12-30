/** How wide the letters of Arial are, and of all fonts that are made as wide as it, such as Helvetica and Arimo. */

/** The letters, by how many thousandths of the size of the text they are wide. Others are as wide as most. */
const PLAIN: Readonly<Record<string, string>> = {
  191: "'",
  222: 'ijl‘’',
  260: '|',
  278: ' !,./:;I[\\]ft',
  333: '()-`r“”·',
  334: '{}',
  350: '•',
  355: '"',
  389: '*',
  469: '^',
  500: 'Jcksvxyz',
  584: '+<=>~',
  611: 'FTZß',
  667: '&ABEKPSVXY',
  722: 'CDHNRUw',
  778: 'GOQ',
  833: 'Mm',
  889: '%',
  944: 'W',
  1000: '—…',
  1015: '@',
};
const BOLD: Readonly<Record<string, string>> = {
  238: "'",
  278: ' ,./I\\ijl‘’',
  280: '|',
  333: '!()-:;[]`ft·',
  350: '•',
  389: '*r{}',
  474: '"',
  500: 'z“”',
  584: '+<=>^~',
  611: '?FLTZbdghnopquß',
  667: 'EPSVXY',
  722: '&ABCDHKNRU',
  778: 'GOQw',
  833: 'M',
  889: '%m',
  944: 'W',
  975: '@',
  1000: '—…',
};
const USUAL = 0.556;
const byLetter = (widths: Readonly<Record<string, string>>): ReadonlyMap<string, number> =>
  new Map(
    Object.entries(widths).flatMap(([width, letters]) =>
      Array.from(letters, (letter) => [letter, Number(width) / 1000] as const),
    ),
  );
const [plain, bold] = [byLetter(PLAIN), byLetter(BOLD)];

/** How wide a letter is in a text of size 1. One with an accent is as wide as without it. */
export function letterWidth(letter: string, isBold: boolean): number {
  const widths = isBold ? bold : plain;
  return widths.get(letter) ?? widths.get(letter.normalize('NFD').charAt(0)) ?? USUAL;
}
