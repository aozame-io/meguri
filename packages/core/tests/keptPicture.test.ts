/** The last picture, kept on a texture: it is given back to the canvas so that WebKit shows it, too. */
import { expect, test } from 'bun:test';

import { Kept } from '../src/painter/kept';

/** A card as that of WebKit: what is on the canvas has been shown, and goes away with the next thing that is drawn, cleared or read. A copy does not count. */
function webkit() {
  let [canvas, texture, isShown] = ['', '', false];
  const bound: Record<string, object | null> = { read: null, draw: null };
  const begin = (): void => {
    if (isShown) canvas = '';
    isShown = false;
  };
  const gl = {
    READ_FRAMEBUFFER: 'read',
    DRAW_FRAMEBUFFER: 'draw',
    FRAMEBUFFER: 'both',
    createTexture: () => ({}),
    createFramebuffer: () => ({}),
    bindFramebuffer(target: string, frame: object | null) {
      (target === 'both' ? ['read', 'draw'] : [target]).forEach((one) => {
        bound[one] = frame;
      });
    },
    clear() {
      begin();
      if (bound['draw'] === null) canvas = '';
    },
    blitFramebuffer() {
      const from = bound['read'] === null ? canvas : texture;
      if (bound['draw'] === null) canvas = from;
      else texture = from;
    },
    ...Object.fromEntries(
      [
        'activeTexture',
        'bindTexture',
        'texStorage2D',
        'framebufferTexture2D',
        'disable',
        'deleteFramebuffer',
        'deleteTexture',
      ].map((name) => [name, () => undefined]),
    ),
  };
  return {
    // Only what is used of it
    gl: gl as unknown as WebGL2RenderingContext,
    paint: (what: string) => {
      begin();
      canvas = what;
    },
    /** The browser puts the canvas on the screen. */
    show: () => {
      begin();
      isShown = true;
      return canvas;
    },
    next: () => {
      isShown = true;
    },
  };
}

test('the picture is still there when it is given back without anything new on it', () => {
  const card = webkit();
  const kept = new Kept(card.gl);
  card.paint('a drawing');
  kept.keep({ scale: 1, x: 0, y: 0 }, { width: 10, height: 10 });
  card.next();
  kept.show();
  expect(card.show()).toBe('a drawing');
});
