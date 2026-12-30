/** Going from shape to shape on the screen. */
import { afterEach, describe, expect, test } from 'bun:test';

import { flush, setupDom } from '../../../tests/dom';
import { createExplorer, hasJoins, type Explorer } from '../src/explore/explorer';
import type { Page } from '../src/model';
import { shape, pageOf, CHAIN, fan } from './exploreSamples';
import { thingId, thingIds } from './ids';

setupDom();

describe('on the screen', () => {
  let explorer: Explorer | undefined;
  afterEach(() => {
    explorer?.destroy();
    explorer = undefined;
    document.body.replaceChildren();
  });
  const opened = (page: Page, start?: string, onChange?: () => void): Explorer => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { value: 800, configurable: true });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      value: 600,
      configurable: true,
    });
    const host = document.createElement('div');
    document.body.append(host);
    explorer = createExplorer(host, {
      page,
      start,
      ...(onChange === undefined ? {} : { onChange }),
    });
    return explorer;
  };
  const key = (name: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    document.querySelector('.meguri-canvas')?.dispatchEvent(event);
    return event;
  };
  const ids = ({ stage }: Explorer): string[] =>
    stage.editor.page().things.flatMap(({ id, kind }) => (kind === 'shape' ? [id] : []));

  test('goes from one shape to the next, and back', () => {
    const made = opened(pageOf(...CHAIN), 'a');
    expect(made.now()).toEqual({ id: thingId('a'), name: 'a' });
    expect(made.counts()).toEqual({ in: 0, out: 1 });
    expect(made.canGoBack()).toBe(false);
    made.go(thingId('b'));
    expect(ids(made)).toEqual(['b', 'a', 'c', 'x']);
    expect(made.stage.editor.selection()).toEqual(thingIds('b'));
    made.go(thingId('b'));
    made.back();
    expect(made.now()?.id).toBe(thingId('a'));
    made.back();
    expect(ids(made)).toEqual(['a', 'b']);
  });
  test('shows more and less, and only one way', () => {
    const made = opened(pageOf(...CHAIN), 'a');
    made.setLevels(2);
    expect(ids(made)).toEqual(['a', 'b', 'c', 'x']);
    expect(made.canGrow()).toBe(true);
    made.setWay('out');
    expect(ids(made)).toEqual(['a', 'b', 'c']);
    made.setLevels(0);
    expect(made.levels()).toBe(1);
    expect(made.way()).toBe('out');
  });
  test('Enter goes on to the chosen shape and opens the sign, and Escape is left to the window', async () => {
    let told = 0;
    const made = opened(pageOf(...fan(20)), 'n0', () => {
      told += 1;
    });
    await flush();
    made.stage.editor.select(thingIds('hub'));
    expect(key('Enter').defaultPrevented).toBe(true);
    expect(made.now()?.id).toBe(thingId('hub'));
    made.stage.editor.select(thingIds('more hub'));
    key('Enter');
    expect(ids(made)).toHaveLength(21);
    expect(key('Escape').defaultPrevented).toBe(false);
    expect(made.stage.editor.selection()).toEqual(thingIds('hub'));
    expect(told).toBeGreaterThan(1);
  });
  test('begins at the shape a chosen line comes from, or else at the busiest', () => {
    expect(opened(pageOf(...CHAIN), 'c-d').now()?.id).toBe(thingId('c'));
    expect(opened(pageOf(...CHAIN, shape(thingId('alone'))), 'alone').now()?.id).toBe(thingId('b'));
  });
  test('a page without lines has nothing to go through', () => {
    const page = pageOf(shape(thingId('a')));
    expect(hasJoins(page)).toBe(false);
    expect(hasJoins(pageOf(...CHAIN))).toBe(true);
    const made = opened(page);
    expect(made.now()).toBeUndefined();
    expect(ids(made)).toEqual([]);
  });
});
