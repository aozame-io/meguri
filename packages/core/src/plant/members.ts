/** The fields and methods of a class, line by line. */
import { saidIn } from './text';

const RULE = /^(?:--|\.\.|==|__)(?: ?(?<title>.+?) ?(?:--|\.\.|==|__))?$/u;
/** Says how it looks, or where it goes. */
const MODIFIER = /\{(?:static|abstract|classifier|field|method)\}\s?/giu;

export function members() {
  const [fields, methods]: [string[], string[]] = [[], []];
  /** Once there is a rule in it, all stay in their order. */
  let blocks: string[][] | undefined;
  return {
    add(line: string): void {
      const rule = RULE.exec(line);
      if (rule !== null) {
        blocks ??= [[...fields, ...methods]];
        const title = rule.groups?.['title'];
        blocks.push(title === undefined ? [] : [saidIn(title)]);
        return;
      }
      const row = saidIn(line.replaceAll(MODIFIER, '').replace(/^\\(?=[-~#+])/u, ''));
      if (row === '') return;
      if (blocks === undefined) {
        const isMethod =
          /\{method\}/iu.test(line) || (line.includes('(') && !/\{field\}/iu.test(line));
        (isMethod ? methods : fields).push(row);
      } else {
        blocks.at(-1)?.push(row);
      }
    },
    rows: (): string[][] => (blocks ?? [fields, methods]).filter((rows) => rows.length > 0),
  };
}
export type Members = ReturnType<typeof members>;
