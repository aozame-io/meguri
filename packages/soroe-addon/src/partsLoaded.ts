/** Loads the editor with its styles, once a page has a diagram to show. Stories get nothing of it. */
import type { drawPart, showFlow } from './parts';

type Parts = { readonly showFlow: typeof showFlow; readonly drawPart: typeof drawPart };
const MARK = 'data-meguri-styles';

export async function partsLoaded(): Promise<Parts> {
  const [parts, { stylesText }] = await Promise.all([import('./parts'), import('./styles')]);
  const styles = stylesText();
  if (styles !== '' && document.querySelector(`style[${MARK}]`) === null) {
    const element = document.createElement('style');
    element.setAttribute(MARK, '');
    element.textContent = styles;
    document.head.append(element);
  }
  return parts;
}
