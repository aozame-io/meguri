/** The marks around what was made of a drawing in a text of Markdown, and what a person is asked to write there. */
const COMMENT = /^(?:<!--|\{\/\*)\s*(?<said>[\s\S]*?)\s*(?:-->|\*\/\})\s*$/u;
const saidIn = (text: string): string => COMMENT.exec(text)?.groups?.['said'] ?? '';

/** Whether a block is such a mark. A reader has no use for it. */
export const isMark = (text: string): boolean => /^\/?meguri(?::|$)/u.test(saidIn(text));
/** What is to be written in the place of a block, if it asks for something. */
export function askIn(text: string): string | undefined {
  const said = saidIn(text);
  return said.startsWith('✎') ? said.slice(1).trim() : undefined;
}
