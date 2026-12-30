/** The editor on a phone or a tablet: one finger moves the sheet, and chooses, writes and asks for the menu. */
import { afterEach, beforeAll, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { all, one } from '../../../tests/stage';
import { readDrawio } from '../../core/src/file/read';
import type { Diagram } from '../../core/src/model';
import { cells, fileOf, PAIR } from '../../core/tests/samples';
import {
  canvas,
  clear,
  drag,
  onScreen,
  open,
  pointer,
  press,
  said,
  shape,
  thing,
} from './editorStage';

setupDom();
let pair: Diagram;
let asked: typeof globalThis.matchMedia;
beforeAll(async () => {
  asked = globalThis.matchMedia;
  pair = await readDrawio(fileOf(cells(PAIR)));
});
afterEach(() => {
  clear();
  globalThis.matchMedia = asked;
});

describe('a finger', () => {
  const touch = { pointerType: 'touch' };
  test('moves the sheet, chooses by a tap, and then moves the thing', async () => {
    const editor = await open({ diagram: pair });
    const [before] = onScreen(0, 0);
    await drag(
      thing('a'),
      [
        [60, 60],
        [100, 60],
        [160, 60],
      ],
      touch,
    );
    expect(onScreen(0, 0)[0] - before).toBeGreaterThan(50);
    expect(editor.edits()).toBe(0);
    await press(thing('a'), 60, 60, touch);
    expect(said()).toStartWith('Rectangle “One”');
    await drag(
      thing('a'),
      [
        [60, 60],
        [100, 60],
        [160, 60],
      ],
      touch,
    );
    expect(shape(editor.now(), 'a').box.x).toBe(140);
  });
  test('writes after two taps, in letters that Safari does not zoom to', async () => {
    globalThis.matchMedia = (query) =>
      Object.assign(new EventTarget(), { matches: query.includes('coarse') }) as MediaQueryList;
    await open({ diagram: pair });
    const [clientX, clientY] = onScreen(60, 60);
    const tap = async (): Promise<void> => {
      await press(thing('a'), 60, 60, touch);
      canvas().dispatchEvent(new MouseEvent('click', { bubbles: true, clientX, clientY }));
      await flush();
    };
    await tap();
    expect(all('.meguri-field')).toHaveLength(0);
    await tap();
    expect(one('.meguri-field').style.fontSize).toBe('16px');
    expect(one('.meguri-field').style.transform).toBe('scale(0.75)');
  });
  test('writes with another tap on what is chosen already, however late, and not after a drag', async () => {
    await open({ diagram: pair });
    const [clientX, clientY] = onScreen(60, 60);
    const tap = async (): Promise<void> => {
      await press(thing('a'), 60, 60, touch);
      canvas().dispatchEvent(new MouseEvent('click', { bubbles: true, clientX, clientY }));
      await flush();
    };
    await tap();
    await flush(500);
    expect(all('.meguri-field')).toHaveLength(0);
    await tap();
    expect(all('.meguri-field')).toHaveLength(1);
  });
  test('that stays asks for the menu when it is lifted, or moves what it is on', async () => {
    const editor = await open({ diagram: pair });
    const [from, to] = [onScreen(60, 60), onScreen(160, 60)];
    pointer('pointerdown', thing('a'), from, touch);
    await flush(560);
    expect(said()).toStartWith('Rectangle “One”');
    pointer('pointermove', canvas(), onScreen(100, 60), touch);
    pointer('pointermove', canvas(), to, touch);
    pointer('pointerup', canvas(), to, touch);
    await flush();
    expect(shape(editor.now(), 'a').box.x).toBe(140);
    expect(editor.edits()).toBe(1);
  });
});
