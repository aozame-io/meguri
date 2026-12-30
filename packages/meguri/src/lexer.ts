import { lexerOf, type Lexer } from './markdownBlocks';

/** Loads what reads Markdown: most pages never need it. */
export const lexer = async (): Promise<Lexer> => {
  const { lexer: read } = await import('marked');
  return lexerOf(read);
};
