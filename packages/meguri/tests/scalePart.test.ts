/** Scaling with lines and text, picking a color from the screen, and pictures that become shapes. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom, waitFor } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import type { DiagramEditorProps } from '../src/diagramEditorProps';
import { canPickColor, pickColor } from '../src/screenColor';
import {
  canvas,
  clear,
  click,
  drag,
  key,
  open,
  press,
  shape,
  thing,
  thingsOf,
  type Opened,
} from './editorStage';

setupDom();
afterEach(clear);

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50"><rect width="40" height="20" fill="#ff0000"/><circle cx="90" cy="40" r="10" fill="#0000ff"/></svg>';
const BOX = 'x="100" y="100" width="100" height="50"';
const opened = async (style: string, props: Partial<DiagramEditorProps> = {}): Promise<Opened> => {
  const diagram = await readDrawio(
    fileOf(cells(vertex('a', style.includes('image') ? '' : 'One', style, BOX))),
  );
  const editor = await open({ defaultDiagram: diagram, ...props });
  await press(thing('a'), 150, 125);
  return editor;
};
const has = (label: string): boolean =>
  all('button').some(({ textContent }) => textContent.trim() === label);
const PART = 'section[aria-label="Scale with lines and text"]';
const startScaling = async (): Promise<void> => {
  await click('Order and groups');
  await click('Scale with lines and text');
};

describe('scaling with lines and text', () => {
  const STYLE = 'strokeWidth=2;fontSize=12;';
  const corner = '[data-handle="se"]';
  const wider = [
    [200, 150],
    [230, 160],
    [300, 200],
  ] as const;

  test('a handle takes the line and the letters along, until it is done', async () => {
    const { now, edits } = await opened(STYLE);
    expect(all(PART)).toHaveLength(0);
    await startScaling();
    expect(all(PART)).toHaveLength(1);
    await drag(one(corner), wider);
    expect(edits()).toBe(1);
    expect(shape(now(), 'a')).toMatchObject({
      box: { x: 100, y: 100, width: 200, height: 100 },
      look: { strokeWidth: 4 },
      textLook: { size: 24 },
    });
    await click('Done');
    expect(all(PART)).toHaveLength(0);
    await drag(one(corner), [
      [300, 200],
      [330, 230],
      [400, 250],
    ]);
    expect(shape(now(), 'a').box.width).toBe(300);
    expect(shape(now(), 'a')).toMatchObject({ look: { strokeWidth: 4 }, textLook: { size: 24 } });
  });
  test('by a number, from the upper left corner, and one step takes it back', async () => {
    const { now } = await opened(STYLE);
    await startScaling();
    const field = one(`${PART} input`);
    if (!(field instanceof HTMLInputElement)) throw new TypeError('no field');
    expect(field.value).toBe('200');
    field.value = '50';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
    await click('Scale');
    expect(shape(now(), 'a')).toMatchObject({
      box: { x: 100, y: 100, width: 50, height: 25 },
      look: { strokeWidth: 1 },
      textLook: { size: 6 },
    });
    await click('Undo');
    expect(shape(now(), 'a')).toMatchObject({
      box: { x: 100, y: 100, width: 100, height: 50 },
      look: { strokeWidth: 2 },
      textLook: { size: 12 },
    });
  });
  test('Escape is the end of it, too', async () => {
    await opened(STYLE);
    await startScaling();
    canvas().focus();
    await key('Escape');
    expect(all(PART)).toHaveLength(0);
  });
});

/** A browser that can take a color from the screen. */
function withDropper(open_: () => Promise<{ sRGBHex: string }>): Disposable {
  Object.defineProperty(globalThis, 'EyeDropper', {
    configurable: true,
    value: class {
      readonly open = open_;
    },
  });
  return {
    [Symbol.dispose]() {
      Reflect.deleteProperty(globalThis, 'EyeDropper');
    },
  };
}
describe('a color from the screen', () => {
  test('is only there where the browser has it', async () => {
    expect(canPickColor()).toBe(false);
    expect(await pickColor()).toBeUndefined();
  });
  test.each([
    ['#A1B2C3', '#a1b2c3'],
    ['rgb(1, 20, 255)', '#0114ff'],
    ['rgba(1, 20, 255, 1)', '#0114ff'],
    ['red', undefined],
  ])('%s', async (sRGBHex, expected) => {
    using _ = withDropper(() => Promise.resolve({ sRGBHex }));
    expect(await pickColor()).toBe(expected);
  });
  test('nothing when somebody changes their mind', async () => {
    using _ = withDropper(() => Promise.reject(new DOMException('no', 'AbortError')));
    expect(await pickColor()).toBeUndefined();
  });
  test('the fill of the chosen shape becomes it', async () => {
    using _ = withDropper(() => Promise.resolve({ sRGBHex: '#123456' }));
    const { now } = await opened('fillColor=#ff0000;');
    // happy-dom has no popovers, so this says that it opened. It is heard from an effect of the panel on
    await waitFor(() => {
      const opens = Object.assign(new Event('beforetoggle'), { newState: 'open' });
      one('[popover][aria-label="Fill"]').dispatchEvent(opens);
      return has('Pick from the screen');
    });
    await click('Pick from the screen');
    await waitFor(() => shape(now(), 'a').look.fill === '#123456');
  });
});

describe('an SVG', () => {
  const PICTURE = `shape=image;image=data:image/svg+xml,${btoa(SVG)};`;
  test('on the page becomes shapes with a button', async () => {
    const { now, edits } = await opened(PICTURE);
    await click('Turn into shapes');
    await waitFor(() => edits() === 1);
    expect(thingsOf(now())).toHaveLength(3);
    expect(shape(now(), 'a').image).toBeUndefined();
    await click('Undo');
    expect(shape(now(), 'a').image).toStartWith('data:image/svg+xml');
  });
  test('has no such button where it is cut', async () => {
    await opened(`${PICTURE}clipPath=inset(10% 10% 10% 10%);`);
    expect(has('Show all again')).toBe(true);
    expect(has('Turn into shapes')).toBe(false);
  });
  test('its text pasted comes as shapes', async () => {
    const { now, edits } = await opened('');
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => SVG } });
    document.dispatchEvent(event);
    await waitFor(() => edits() === 1);
    const looks = thingsOf(now()).flatMap((it) => (it.kind === 'shape' ? [it.look.fill] : []));
    expect(looks).toContain('#ff0000');
    expect(looks).toContain('#0000ff');
    expect(all('[data-part="frame"]').length).toBeGreaterThan(0);
  });
});
