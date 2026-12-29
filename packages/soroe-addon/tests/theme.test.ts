/** The editor on a docs page looks as the page does, though the two have other names for their colors. */
import { expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { followTheme } from '../src/theme';

setupDom();

test('follows the theme of the docs page, and the colors that a catalog sets itself', async () => {
  document.body.innerHTML = '<div id="docs-root"><div id="flow"></div></div>';
  const [page, flow] = ['#docs-root', '#flow'].map((name) =>
    document.querySelector<HTMLElement>(name),
  );
  if (!page || !flow) throw new Error('no page');
  followTheme(flow);
  expect(flow.dataset['najimuTheme']).toBe('light');
  expect(flow.style.getPropertyValue('--najimu-font')).toBe('var(--soroe-font)');
  expect(flow.style.getPropertyValue('--najimu-accent')).toBe('var(--soroe-accent)');
  expect(flow.style.getPropertyValue('--najimu-control-m')).toBe('var(--soroe-control-m)');

  page.dataset['soroeTheme'] = 'dark';
  page.style.setProperty('--soroe-accent', '#ff8800');
  await Bun.sleep(0);
  expect(flow.dataset['najimuTheme']).toBe('dark');
  expect(flow.style.getPropertyValue('--najimu-accent')).toBe('#ff8800');

  page.removeAttribute('style');
  await Bun.sleep(0);
  expect(flow.style.getPropertyValue('--najimu-accent')).toBe('var(--soroe-accent)');
});
