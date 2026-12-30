/** The script in an HTML file with a drawing (`mise run build:viewer` packs it into `code.ts`): what stands around the drawing. */
import { createViewer } from './viewer';

const WORDS = {
  en: {
    out: 'Zoom out',
    in: 'Zoom in',
    fit: 'Show all',
    find: 'Find a text',
    next: 'Next',
    full: 'Full screen',
  },
  ja: {
    out: '縮小',
    in: '拡大',
    fit: '全体を表示',
    find: '文字を探す',
    next: '次へ',
    full: '全画面',
  },
  zh: { out: '缩小', in: '放大', fit: '显示全部', find: '查找文字', next: '下一个', full: '全屏' },
};
const isKnown = (name: string): name is keyof typeof WORDS => name in WORDS;
const language = navigator.languages.map((one) => one.slice(0, 2).toLowerCase()).find(isKnown);
const words = WORDS[language ?? 'en'];

function button(title: string, text: string, press: () => void): HTMLButtonElement {
  const made = document.createElement('button');
  made.textContent = text;
  if (title !== text) {
    made.title = title;
    made.ariaLabel = title;
  }
  made.addEventListener('click', press);
  return made;
}

/** So that the address leads to the page that is seen, and loading it anew does too. */
function tell(page: number): void {
  try {
    history.replaceState(null, '', `#page-${String(page + 1)}`);
  } catch {
    // The frame that it is in has no address of its own
  }
}

function begin(host: HTMLElement): void {
  const links = [...document.querySelectorAll('nav a')];
  const scale = button('100%', '100%', () => viewer.zoomTo(1));
  const count = document.createElement('output');
  const field = document.createElement('input');
  Object.assign(field, { type: 'search', placeholder: words.find, ariaLabel: words.find });
  const next = button(words.next, '↓', () => step(1));
  let at = 0;
  const list = () => viewer.found(field.value);
  const go = (to: number): void => {
    const all = list();
    at = all.length === 0 ? 0 : (to + all.length) % all.length;
    viewer.goTo(all[at]);
    count.textContent =
      field.value.trim() === ''
        ? ''
        : `${String(all.length > 0 ? at + 1 : 0)}/${String(all.length)}`;
    next.hidden = all.length < 2;
  };
  const step = (by: number): void => go(at + by);
  field.addEventListener('input', () => go(0));
  field.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    if (event.key === 'Enter') step(event.shiftKey ? -1 : 1);
    if (event.key !== 'Escape') return;
    field.value = '';
    go(0);
    host.focus();
  });
  next.hidden = true;
  const tools = document.createElement('div');
  tools.className = 'tools';
  tools.append(
    field,
    count,
    next,
    button(words.out, '−', () => viewer.zoom(-1)),
    scale,
    button(words.in, '+', () => viewer.zoom(1)),
    button(words.fit, words.fit, () => viewer.fit()),
  );

  if (document.fullscreenEnabled && host.querySelector('[data-slide]') !== null)
    tools.append(
      button(words.full, words.full, () => {
        void host.requestFullscreen();
        host.focus();
      }),
    );

  let known = 0;
  links.forEach((link, i) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      viewer.show(i);
    });
  });

  // From here on the pages lie in one place, and the style sheet knows it
  document.documentElement.classList.add('viewer');
  document.querySelector('header')?.append(tools);
  host.tabIndex = 0;
  const viewer = createViewer(host, {
    onChange() {
      scale.textContent = `${String(Math.round(viewer.view().scale * 100))}%`;
      links.forEach((link, i) => {
        link.ariaCurrent = i === viewer.at() ? 'page' : null;
      });
      if (viewer.at() !== known) tell(viewer.at());
      known = viewer.at();
    },
  });
  const turn = (): void => {
    const page = Number(/^#page-(?<page>\d+)$/u.exec(location.hash)?.groups?.['page'] ?? 1) - 1;
    viewer.show(page);
  };
  addEventListener('hashchange', turn);
  document.addEventListener('keydown', (event) => {
    if (event.key !== '/' || event.target === field) return;
    event.preventDefault();
    field.focus();
  });
  turn();
  host.dataset['quiet'] = '';
  host.addEventListener('blur', () => void delete host.dataset['quiet'], { once: true });
  host.focus({ preventScroll: true });
}

const host = document.querySelector('main');
if (host !== null) begin(host);
