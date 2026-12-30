/** The words of ZenUML, each to be found where the reader stands in the text. */
const NAME = String.raw`(?:"[^"\n]*"|[\p{L}_$][\p{L}\d_$]*(?:-[\p{L}\d_$]+)*(?!-?[\p{L}\d_$]))`;
/** `[rocket]` is a small picture before a name. */
const ICON = String.raw`(?:\[[^[\]\n]+\][^\S\n]*)?`;
const LABEL = String.raw`(?:[^\S\n]*:[^\S\n]*(?<label>[^\n]*))?`;
const own = (pattern: string): RegExp => new RegExp(pattern, 'uy');
export const GAP = own(String.raw`(?:[\s;]|/\*[\s\S]*?\*/)+`);
export const ASIDE = own(
  String.raw`(?:@(?:start|end)(?:uml|zenuml)|accTitle[^\S\n]*:|accDescr[^\S\n]*:)[^\n]*|accDescr\s*\{[^}]*\}`,
);
export const COMMENT = own(String.raw`//(?<said>[^\n]*)`);
export const TITLE = own(String.raw`title(?:[^\S\n]+(?<said>[^\n=.(:][^\n]*))?(?=\n|$)`);
export const DIVIDER = own(String.raw`==+[^\S\n]*(?<said>[^\n]*?)[^\S\n]*=*[^\S\n]*(?=\n|$)`);
export const GROUP = own(
  String.raw`group(?![\p{L}\d_])[^\S\n]*(?<name>${NAME})?[^\S\n]*(?<color>#\w+)?\s*\{`,
);
export const STARTER = own(String.raw`@Starter\((?<name>[^)\n]*)\)`);
const NAMED = String.raw`(?:@(?<form>[\p{L}\d_-]+)[^\S\n]*)?(?:<<(?<kind>[^>\n]*)>>[^\S\n]*)?${ICON}(?<name>${NAME})(?:[^\S\n]+as[^\S\n]+(?<label>${NAME}))?(?:[^\S\n]+\d+)?(?:[^\S\n]*(?<color>#\w+))?`;
/** In a group, more than one may stand in a line. */
export const MEMBER = own(NAMED);
export const DECLARED = own(String.raw`${NAMED}[^\S\n]*(?=[\n;}]|//|$)`);
export const REPLY = own(
  String.raw`@(?:return|reply)\s+${ICON}(?<from>${NAME})[^\S\n]*--?>[^\S\n]*${ICON}(?<to>${NAME})${LABEL}`,
);
export const ARROW = own(
  String.raw`${ICON}(?<from>${NAME})[^\S\n]*(?<arrow>--?>)[^\S\n]*(?!new\b)${ICON}(?<to>${NAME})(?![^\S\n]*\.)${LABEL}`,
);
export const SENDER = own(String.raw`${ICON}(?<from>${NAME})[^\S\n]*->[^\S\n]*`);
export const IMPLIED = own(String.raw`${ICON}(?<to>${NAME})[^\S\n]*:[^\S\n]*(?<label>[^\n]*)`);
export const RETURN = own(String.raw`return(?![\p{L}\d_(])[^\S\n]*(?<said>[^\n;}]*)`);
export const GIVEN = own(
  String.raw`(?:(?:const|readonly|static)[^\S\n]+)?(?:${NAME}[^\S\n]+)?(?<name>${NAME})[^\S\n]*=(?!=)[^\S\n]*(?:await[^\S\n]+)?`,
);
export const AWAIT = own(String.raw`await[^\S\n]+`);
export const NEW = own(String.raw`new[^\S\n]+${ICON}(?<name>${NAME})`);
export const TARGET = own(String.raw`${ICON}(?<name>${NAME})[^\S\n]*\.[^\S\n]*(?=[\p{L}_$"])`);
export const METHOD = own(String.raw`\.?[^\S\n]*(?<name>${NAME})[^\S\n]*`);
export const FRAME = own(
  String.raw`(?<word>while|for|forEach|foreach|loop|opt|par|critical|section|frame|if|try)(?![\p{L}\d_])[^\S\n]*(?=[({\n]|$)`,
);
export const PART = own(
  String.raw`\s*(?<word>else[^\S\n]+if|else|catch|finally)(?![\p{L}\d_])[^\S\n]*`,
);
export const REF = own(String.raw`ref[^\S\n]*(?=\()`);
export const OPEN = own(String.raw`\s*\{`);
export const CLOSE = own(String.raw`\s*\}`);
/** The words over a frame. */
export const WORDS: Readonly<Record<string, string>> = {
  while: 'loop',
  for: 'loop',
  forEach: 'loop',
  foreach: 'loop',
  if: 'alt',
  frame: 'section',
};
