/** What the page can paint with. Asked before the program is loaded, which many a page then need not do. */

let known: 'real' | 'program' | 'none' | undefined;

/**
 * `real`: a graphics card. `program`: only a program that does what one would, as far as the browser tells. `none`: neither.
 * It is asked for once, as that takes a moment.
 */
export function cardOf(page: Document): NonNullable<typeof known> {
  if (known !== undefined) return known;
  const gl = page.createElement('canvas').getContext('webgl2');
  if (gl === null) {
    known = 'none';
    return known;
  }
  const told = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(told?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
  known = /swiftshader|llvmpipe|softpipe|software|basic render/iu.test(name) ? 'program' : 'real';
  // A page may have only a few of them
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return known;
}
