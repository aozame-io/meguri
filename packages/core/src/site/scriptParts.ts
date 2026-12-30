/** The parts of the script of a page, as they are written into it. Only those that a page needs are there. */

import { BECOME, ON_MOUSE } from './variantParts';

const BASE = `
/** The screens on the way here, each with how it came. The last one is in front. */
let way = [];
let finish = () => {};

function byId(id) {
  return document.getElementById(id);
}
function isFront(id) {
  return way.at(-1)?.id === id;
}

/** The last screen, and those that it lies over. */
const seen = (steps) => steps.slice(Math.max(0, steps.findLastIndex(({ how }) => how.as !== 'over')));

/**
 * Shows another screen. \`as\` is how it comes: 'push', 'slide', 'fade', 'over' (it lies on the last one, as a dialog) or
 * 'swap' (in the place of a dialog). \`from\` is the side that it comes from, and \`time\` is in milliseconds.
 */
function go(id, how = {}) {
  const last = way.at(-1);
  const behind = seen(way).slice(0, -1).findLastIndex((step) => step.id === id);
  if (behind !== -1) {
    // From a dialog to the screen behind it is the way back
    show(way.slice(0, way.length - seen(way).length + behind + 1), last.how, true);
  } else if (how.as === 'swap' && last?.how.as === 'over') {
    show([...way.slice(0, -1), { ...last, id }], how);
  } else {
    show([...way, { id, how }], how);
  }
}

/** Goes to the screen before, or closes a dialog. */
function back() {
  if (way.length > 1) show(way.slice(0, -1), way.at(-1).how, true);
}

function show(next, how, isBack = false) {
  finish();
  const app = byId('app');
  const [before, after] = [seen(way), seen(next)];
  way = next;
  const isIn = (steps) => (step) => steps.some(({ id }) => id === step.id);
  const [gone, come] = [before.filter((step) => !isIn(after)(step)), after.filter((step) => !isIn(before)(step))];
  const elements = (steps) => steps.map(({ id }) => byId(id));
  app.querySelectorAll('.shade').forEach((shade) => shade.remove());
  const shades = new Map();
  [...(isBack ? [...after, ...gone] : [...gone, ...after])].forEach(({ id, how: { as, shade, keeps } }, depth) => {
    byId(id).hidden = false;
    byId(id).inert = !isFront(id);
    byId(id).style.zIndex = depth * 2 + 1;
    if (as !== 'over') return;
    const element = document.createElement('div');
    element.className = 'shade';
    element.style.zIndex = depth * 2;
    if (shade) element.style.background = shade;
    if (!keeps) element.addEventListener('click', back);
    app.append(element);
    shades.set(id, element);
  });
  after.forEach((step, i) => place(byId(step.id), step.how, after[i - 1]));
  fit();
  const shadesOf = (steps) => steps.flatMap(({ id }) => shades.get(id) ?? []);
  const moving = move(how, isBack, {
    come: elements(come),
    gone: elements(gone),
    shades: how.as === 'over' ? shadesOf(isBack ? gone : come) : [],
  });
  finish = () => {
    finish = () => {};
    moving.forEach((animation) => animation.cancel());
    elements(gone).forEach((screen) => {
      screen.hidden = true;
      screen.dispatchEvent(new Event('hide'));
    });
    shadesOf(gone).forEach((shade) => shade.remove());
  };
  const done = finish;
  if (moving.length === 0) finish();
  else moving[0].finished.then(() => finish === done && finish(), () => {});
  const front = byId(way.at(-1).id);
  if (before.length > 0) front.focus({ preventScroll: true });
  front.dispatchEvent(new Event('show'));
}

/** Where a screen stands that lies on another one: in the middle, at a side, or below what was pressed. */
function place(screen, { as, from = '', below }, behind) {
  const isOver = as === 'over';
  const across = /left$/i.test(from) ? 'start' : /right$/i.test(from) ? 'end' : 'center';
  const down = /^top/.test(from) ? 'start' : /^bottom/.test(from) ? 'end' : 'center';
  screen.style.placeSelf = !isOver ? '' : below ? 'start' : \`\${down} \${across}\`;
  screen.style.margin = '';
  if (!isOver || !below || !behind) return;
  const [button, home] = [byId(below), byId(behind.id)].map((one) => one.getBoundingClientRect());
  const zoom = home.width / byId(behind.id).offsetWidth;
  screen.style.margin = \`\${(button.bottom - home.top) / zoom}px 0 0 \${(button.left - home.left) / zoom}px\`;
}

function move({ as, from = as === 'over' ? '' : 'right', time = 0, ease = 'ease-out' }, isBack, { come, gone, shades }) {
  if (!as || time === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return [];
  const run = (screens, frames) =>
    screens.map((screen) => screen.animate(frames, { duration: time, easing: ease, fill: 'both' }));
  const side = /left$/i.test(from) ? '-100% 0' : /right$/i.test(from) ? '100% 0' : from === 'top' ? '0 -100%' : '0 100%';
  const other = side.replace(/-?100%/, (part) => (part === '100%' ? '-100%' : '100%'));
  const [top, under] = isBack ? [gone, come] : [come, gone];
  const turned = (frames) => (isBack ? frames.toReversed() : frames);
  const isFading = as === 'fade' || as === 'swap' || from === '' || from === 'under';
  return [
    ...run(top, turned(isFading ? [{ opacity: 0 }, { opacity: 1 }] : [{ translate: side }, { translate: '0 0' }])),
    ...run(shades, turned([{ opacity: 0 }, { opacity: 1 }])),
    ...(as === 'push' ? run(under, turned([{ translate: '0 0' }, { translate: other }])) : []),
  ];
}

/** Makes the screen smaller where the window is narrower. */
function fit() {
  const { width } = getComputedStyle(byId(seen(way)[0].id));
  byId('app').style.zoom = Math.min(1, document.documentElement.clientWidth / parseFloat(width));
}

function begin(first) {
  const asked = byId(decodeURIComponent(location.hash.slice(1)));
  document.querySelectorAll('.screen').forEach((screen) => {
    screen.hidden = true;
  });
  go(asked?.classList.contains('screen') ? asked.id : first);
  addEventListener('resize', fit);
  addEventListener('keydown', ({ key }) => {
    if (key === 'Escape' && way.at(-1).how.as === 'over' && !way.at(-1).how.keeps) back();
  });
}
`;

const ON_PRESS = `
function onPress(id, act) {
  byId(id).addEventListener('click', (event) => {
    // What lies in it may be pressed too
    event.stopPropagation();
    if (!event.target.closest('a')) act();
  });
  if (byId(id).tagName === 'BUTTON') return;
  byId(id).addEventListener('keydown', (event) => {
    if (event.target === byId(id) && event.key === 'Enter') act();
  });
}
`;
const ON_POINTER = `
function onPointer(id, name, act) {
  byId(id).addEventListener(name, (event) => {
    // A finger is over nothing
    if (event.pointerType !== 'touch' || /down|up/.test(name)) act();
  });
  // With the keys, or with a finger
  byId(id).addEventListener('click', (event) => {
    if (event.detail === 0 || (event.pointerType === 'touch' && !/down|up/.test(name))) act();
  });
}
`;
const ON_DRAG = `
function onDrag(id, act) {
  let start;
  byId(id).addEventListener('pointerdown', (event) => {
    start = event;
    byId(id).setPointerCapture(event.pointerId);
  });
  byId(id).addEventListener('pointermove', ({ clientX, clientY }) => {
    if (!start || Math.hypot(clientX - start.clientX, clientY - start.clientY) < 8) return;
    start = undefined;
    act();
  });
  byId(id).addEventListener('pointerup', () => {
    start = undefined;
  });
  byId(id).addEventListener('click', (event) => event.detail === 0 && act());
}
`;
const WHILE_OVER = `
/** Until the pointer is neither over it nor over what came. */
function whileOver(id, act) {
  const holds = (element, { clientX, clientY }) => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
  };
  byId(id).addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'touch') return;
    const place = byId(id);
    const before = way.at(-1);
    act();
    const step = way.at(-1);
    if (step === before) return;
    const follow = (moved) => {
      if (way.at(-1) === step && (holds(place, moved) || holds(byId(step.id), moved))) return;
      document.removeEventListener('pointermove', follow);
      if (way.at(-1) === step) back();
    };
    document.addEventListener('pointermove', follow);
  });
  byId(id).addEventListener('click', ({ detail, pointerType }) => {
    if (detail === 0 || pointerType === 'touch') act();
  });
}
`;
const WHILE_PRESSED = `
function whilePressed(id, act) {
  byId(id).addEventListener('pointerdown', () => {
    const before = way.at(-1);
    act();
    const step = way.at(-1);
    if (step === before) return;
    const end = () => {
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
      if (way.at(-1) === step) back();
    };
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
  });
  byId(id).addEventListener('click', (event) => event.detail === 0 && act());
}
`;
const ON_KEY = `
function onKey(screen, key, act) {
  document.addEventListener('keydown', (event) => {
    if (!isFront(screen) || event.repeat || event.key.toLowerCase() !== key.toLowerCase()) return;
    if (event.target.closest('input, textarea, select')) return;
    if (['Enter', ' '].includes(event.key) && event.target.closest('button, a')) return;
    // Only one screen hears it
    event.stopImmediatePropagation();
    event.preventDefault();
    act();
  });
}
`;
const ON_WAIT = `
/** A while after the screen came, if it is still there. */
function onWait(screen, time, act) {
  let timer;
  byId(screen).addEventListener('show', () => {
    clearTimeout(timer);
    timer = setTimeout(() => isFront(screen) && act(), time);
  });
  byId(screen).addEventListener('hide', () => clearTimeout(timer));
}
`;
const SCROLL_TO = `
function bringIntoSight(id) {
  byId(id).scrollIntoView({ behavior: 'smooth' });
}
`;

const SET = `
/** Gives what is remembered other values, and shows them. */
function set(values) {
  Object.assign(state, values);
  document.querySelectorAll('[data-words]').forEach((element) => {
    if (element.dataset.words in values) element.textContent = values[element.dataset.words];
  });
  document.querySelectorAll('[data-shown]').forEach((element) => {
    if (element.dataset.shown in values) element.hidden = !values[element.dataset.shown];
  });
  // Colors and lengths are variables of the style sheet
  const { style } = document.documentElement;
  Object.entries(values).forEach(([name, value]) => {
    if (typeof value !== 'boolean') style.setProperty(\`--\${name}\`, typeof value === 'number' ? \`\${value}px\` : value);
  });
}
`;
const CHANGE_MODE = `
/** What was set in a mode is there again when it comes back. */
function changeMode(name) {
  Object.keys(modes[mode]).forEach((key) => {
    modes[mode][key] = state[key];
  });
  mode = name;
  set({ ...modes[name] });
}
`;

/** In the order that they are written in. */
export const PARTS = {
  onPress: ON_PRESS,
  onPointer: ON_POINTER,
  onDrag: ON_DRAG,
  whileOver: WHILE_OVER,
  whilePressed: WHILE_PRESSED,
  onKey: ON_KEY,
  onWait: ON_WAIT,
  bringIntoSight: SCROLL_TO,
  onMouse: ON_MOUSE,
  become: BECOME,
  set: SET,
  changeMode: CHANGE_MODE,
  base: BASE,
} as const;
export type PartName = keyof typeof PARTS;
