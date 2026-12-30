import { lexerOf, type Lexer } from './markdownBlocks';

/** Loads what reads Markdown: most pages never need it. */
export const lexer = async (): Promise<Lexer> => {
  const { lexer: read } = await import('marked');
  return lexerOf(read);
};
/** The same for MDX. */
export const mdxLexer = async (): Promise<Lexer> => {
  const { readMdx } = await import('./mdx');
  return lexerOf(readMdx);
};
