/** What is done on a page in its own words, and what the page looks like. */
import { afterEach, expect, test } from 'bun:test';

import { setupDom } from '../../../tests/dom';
import { nameOf, watchActions } from '../src/actions';
import { lookOf } from '../src/look';

setupDom();
afterEach(() => {
  document.body.replaceChildren();
});

const show = (html: string): void => {
  document.body.innerHTML = html;
};
const get = (selector: string): HTMLElement => {
  const el = document.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`no ${selector}`);
  return el;
};

test('controls are named as a screen reader names them', () => {
  const named = (html: string): string => {
    show(html);
    return nameOf(get('[data-it]'));
  };
  expect(named('<button data-it>  Add\n to cart </button>')).toBe('Add to cart');
  expect(named('<button data-it aria-label="Close">×</button>')).toBe('Close');
  expect(named('<b id="x">Size</b><button data-it aria-labelledby="x y">L</button>')).toBe('Size');
  expect(named('<label>Email <input data-it></label>')).toBe('Email');
  expect(named('<label for="a">Email</label><input id="a" data-it>')).toBe('Email');
  const years = '<select id="s" aria-labelledby="l s" data-it><option>2026<option>2027</select>';
  expect(named(`<label id="l">Year ${years}</label>`)).toBe('Year');
  expect(named(`<label>Year ${years.replace('aria-labelledby', 'data-x')}</label>`)).toBe('Year');
  expect(named('<input data-it placeholder="Search">')).toBe('Search');
  expect(named('<button data-it><img alt="Home"></button>')).toBe('Home');
  expect(named('<input type="submit" value="Send" data-it>')).toBe('Send');
  expect(named('<input value="secret" data-it>')).toBe('');
  expect(named(`<button data-it>${'long '.repeat(20)}</button>`)).toHaveLength(32);
});

test('typing is one action, a click on a label or into a field is none, passwords stay hidden', () => {
  show(`<label>Email <input id="email"></label> <input id="secret" type="password">
    <label id="label"><input id="box" type="checkbox"> Agree</label>
    <select id="size"><option>S</option><option>L</option></select>
    <button><span id="in">Send</span></button> <p id="text">Text</p>`);
  const actions = watchActions(document);
  const type = (selector: string, value: string, event = 'input'): void => {
    const field = get(selector);
    Reflect.set(field, 'value', value);
    field.dispatchEvent(new Event(event, { bubbles: true }));
  };
  get('#email').click();
  type('#email', 'a');
  type('#email', 'ad');
  type('#secret', 'pw');
  expect(actions.take()).toEqual(['Email: ad', '•••']);
  type('#email', 'ad', 'change');
  get('#text').click();
  expect(actions.take()).toEqual([]);
  get('#box').click();
  get('#in').click();
  expect(actions.take()).toEqual(['Agree', 'Send']);
  type('#size', 'L', 'change');
  expect(actions.take()).toEqual(['L']);
});

test('keys are said as on a keyboard, but not those that write or that press a button', () => {
  show('<ul id="tree" tabindex="0"></ul><label>Email <input></label><button>Send</button>');
  const actions = watchActions(document);
  const press = (selector: string, key: string, more: KeyboardEventInit = {}): void => {
    get(selector).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...more }));
  };
  press('#tree', 'ArrowDown');
  press('#tree', 'Escape');
  press('#tree', 'Shift', { shiftKey: true });
  press('#tree', 'Tab', { shiftKey: true });
  press('#tree', 'k', { ctrlKey: true });
  press('#tree', '?', { shiftKey: true });
  expect(actions.take()).toEqual(['↓', 'Esc', 'Shift+Tab', 'Ctrl+K', '?']);
  press('input', 'a');
  Reflect.set(get('input'), 'value', 'a');
  get('input').dispatchEvent(new Event('input', { bubbles: true }));
  press('input', 'Backspace');
  press('input', 'Enter');
  expect(actions.take()).toEqual(['Email: a', 'Enter']);
  press('button', 'Enter');
  get('button').click();
  expect(actions.take()).toEqual(['Send']);
});

test('two loads of a page look alike, whatever their ids; fields are apart from the page', () => {
  const look = (html: string) => {
    show(html);
    return lookOf(document);
  };
  const form = (id: string, value: string, more = ''): string =>
    `<!--${id}--><style>${id}</style><label for="${id}">Email</label><input id="${id}" value="${value}">${more}`;
  const first = look(form('r1', ''));
  expect(look(form('r2', ''))).toEqual(first);
  expect(look(form('r1', 'ada')).page).toBe(first.page);
  expect(look(form('r1', 'ada')).fields).not.toBe(first.fields);
  expect(look(form('r1', '', '<p>No</p>')).page).not.toBe(first.page);
  expect(look('<p class="a">x</p>').page).not.toBe(look('<p class="b">x</p>').page);
});

test('shadow roots are looked into', () => {
  show('<div id="host"></div>');
  const root = get('#host').attachShadow({ mode: 'open' });
  const before = lookOf(document).page;
  root.innerHTML = '<p>In the shadow</p>';
  expect(lookOf(document).page).not.toBe(before);
});
