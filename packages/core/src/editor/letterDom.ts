/** A text with its letters as elements of the page: written there, read back, and chosen. */
import { darkOf } from '../draw/dark';
import { familyOf, sizeOf } from '../draw/text';
import { saysLine, SIGN_GAP, signsOf, STEP, type LineLook } from '../lists';
import { plain, type RichText, type Run, type TextLook } from '../model';
import { joined, sliced, type Letters } from '../runs';
import { lettersLines } from '../textFlow';

/** How many letters lie before the first chosen one, and before the first after them. */
export type Span = readonly [from: number, to: number];

const isElement = (node: Node): node is HTMLElement => node.nodeType === 1;
const isLine = (node: Node | null): node is HTMLElement =>
  node !== null && isElement(node) && node.dataset['line'] !== undefined;
const lastIn = (node: Node): Node => (node.lastChild === null ? node : lastIn(node.lastChild));

type Signed = { readonly steps: number; readonly sign: string | undefined };

export function letterDom(element: HTMLElement, look: TextLook) {
  const page = element.ownerDocument;
  /** What the elements in the field say of their letters, by the number they carry. */
  const known: Letters[] = [];

  const inEm = (pixels: number): string => `${String(pixels / look.size)}em`;

  const styled = (run: Run): HTMLElement => {
    const { text, ...letters } = run;
    const span = page.createElement('span');
    span.dataset['letters'] = String(known.push(letters) - 1);
    span.textContent = text;
    const { style } = span;
    if (run.bold !== undefined) style.fontWeight = run.bold ? 'bold' : 'normal';
    if (run.italic !== undefined) style.fontStyle = run.italic ? 'italic' : 'normal';
    const { underline = look.underline, strike = look.strike } = run;
    style.textDecoration = lettersLines({ underline, strike }, look, inEm) ?? '';
    if (look.underlineBelow !== undefined) style.textUnderlineOffset = inEm(look.underlineBelow);
    if (run.color !== undefined) style.color = `light-dark(${run.color}, ${darkOf(run.color)})`;
    if (run.size !== undefined) style.fontSize = `${String(run.size / look.size)}em`;
    if (run.family !== undefined) style.fontFamily = familyOf(run.family);
    if (run.back !== undefined)
      style.backgroundColor = `light-dark(${run.back}, ${darkOf(run.back)})`;
    if (run.level !== undefined) {
      style.verticalAlign = run.level === 'sub' ? 'sub' : 'super';
      style.fontSize = `${String(sizeOf(run, look) / look.size)}em`;
      style.lineHeight = '0';
    }
    return span;
  };
  /** A line of a list has an element of its own, which keeps all of it as far in as its first letter. */
  const lineOf = (line: RichText, end: Run | undefined, sign: Signed & LineLook): HTMLElement => {
    const { text: _, ...letters } = end ?? line[0] ?? { text: '' };
    const { above = 0, below = 0 } = sign;
    const { size = look.size, color } = line[0] ?? letters;
    const div = page.createElement('div');
    const { paragraphGap = 0 } = look;
    const room = (known.length > 0 ? paragraphGap : 0) + above;
    if (room > 0) div.style.marginTop = `${String(room / look.size)}em`;
    if (below > 0) div.style.marginBottom = `${String(below / look.size)}em`;
    div.dataset['line'] = String(known.push(letters) - 1);
    div.append(...(line.length === 0 ? [page.createElement('br')] : line.map(styled)));
    if (sign.steps > 0) div.style.paddingInlineStart = `${String(sign.steps * STEP)}em`;
    if (sign.sign === undefined) return div;
    div.dataset['sign'] = sign.sign;
    // In the letters of the sign, which are as large as the first one after it
    div.style.setProperty('--sign-size', `${String(size / look.size)}em`);
    div.style.setProperty('--sign-place', `${String((STEP * look.size) / size)}em`);
    div.style.setProperty('--sign-gap', `${String((SIGN_GAP * look.size) / size)}em`);
    if (color !== undefined)
      div.style.setProperty('--sign-color', `light-dark(${color}, ${darkOf(color)})`);
    return div;
  };
  const linesOf = (now: RichText, looks: readonly LineLook[]): HTMLElement[] => {
    const signs = signsOf(looks);
    let at = 0;
    return plain(now)
      .split('\n')
      .map((line, i) => {
        const end = at + line.length;
        const made = lineOf(sliced(now, at, end), sliced(now, end, end + 1)[0], {
          steps: signs[i]?.steps ?? 0,
          sign: signs[i]?.sign,
          ...looks[i],
        });
        at = end + 1;
        return made;
      });
  };
  const write = (now: RichText, looks: readonly LineLook[]): void => {
    known.length = 0;
    if (looks.some(saysLine) || look.paragraphGap !== undefined || look.firstIndent !== undefined) {
      element.replaceChildren(...linesOf(now, looks));
      return;
    }
    const isOpen = now.length === 0 || now.at(-1)?.text.endsWith('\n') === true;
    // An empty line at the end has no height without it
    element.replaceChildren(...now.map(styled), ...(isOpen ? [page.createElement('br')] : []));
  };

  /** What stands in a part of the field. */
  const readIn = (part: Node): Run[] => {
    const runs: Run[] = [];
    const walk = (node: Node, letters: Letters): void => {
      if (node.nodeType === 3) runs.push({ ...letters, text: node.textContent ?? '' });
      if (!isElement(node) && node !== part) return;
      // One at the end of a line of ours only holds it open
      if (node.nodeName === 'BR' && !(isLine(node.parentNode) && node.nextSibling === null))
        runs.push({ ...letters, text: '\n' });
      if (isLine(node) && node.previousSibling !== null) {
        const before = isLine(node.previousSibling) ? node.previousSibling : undefined;
        runs.push({ ...known[Number(before?.dataset['line'])], text: '\n' });
      } else if (node.nodeName === 'DIV' && node !== part && runs.length > 0)
        runs.push({ text: '\n' });
      const number = isElement(node) ? node.dataset['letters'] : undefined;
      const inside = number === undefined ? letters : (known[Number(number)] ?? letters);
      node.childNodes.forEach((child) => {
        walk(child, inside);
      });
    };
    walk(part, {});
    return runs;
  };
  /** The text, without the line break that only holds an empty line open. */
  const read = (): RichText => {
    const runs = readIn(element);
    const last = lastIn(element);
    const isHeld = last.nodeName === 'BR' && !isLine(last.parentNode);
    return joined(isHeld ? runs.slice(0, -1) : runs);
  };
  /** The chosen letters, while they are in the field. */
  const chosen = (): Span | undefined => {
    const found = page.getSelection();
    if (found === null || found.rangeCount === 0) return undefined;
    const range = found.getRangeAt(0);
    if (!element.contains(range.commonAncestorContainer)) return undefined;
    const long = plain(read()).length;
    const lettersTo = (node: Node, offset: number): number => {
      const before = page.createRange();
      before.setStart(element, 0);
      before.setEnd(node, offset);
      return Math.min(plain(readIn(before.cloneContents())).length, long);
    };
    return [
      lettersTo(range.startContainer, range.startOffset),
      lettersTo(range.endContainer, range.endOffset),
    ];
  };
  /** The place that so many letters lie before, in what we wrote. */
  const placeAt = (letters: number): [Node, number] => {
    let left = letters;
    let within: Node = element;
    // oxlint-disable-next-line no-restricted-syntax -- stops at the line that holds the letter
    for (const line of element.childNodes) {
      if (!isLine(line)) break;
      within = line;
      const long = line.textContent.length;
      if (left <= long) break;
      left -= long + 1;
    }
    // oxlint-disable-next-line no-restricted-syntax -- stops at the text that holds the letter
    for (const { firstChild } of within.childNodes) {
      const long = firstChild?.textContent?.length ?? 0;
      if (firstChild !== null && left <= long) return [firstChild, left];
      left -= long;
    }
    return [within, 0];
  };

  return {
    write,
    read,
    chosen,
    choose: (span: Span): void => {
      page.getSelection()?.setBaseAndExtent(...placeAt(span[0]), ...placeAt(span[1]));
    },
  };
}
