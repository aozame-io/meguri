/** What the viewer needs of any page that it is in: the drawings one over the other, and the frames in them. */
export const SHEET_STYLE = [
  'section{padding:1rem}h2{font-size:1.125rem;margin:0 0 .5rem}',
  // As large as it is drawn, however narrow the window
  'section>div{overflow:auto}section svg{display:block;flex:none}',
  // It has the keys from the start, which nobody has to be told
  'main[data-quiet]:focus-visible{outline:none}',
  '@media screen{',
  '.viewer main{position:relative;flex:1;min-height:0;overflow:hidden;cursor:grab;touch-action:none;user-select:none;border-block:1px solid light-dark(#e2e2e8,#3a3a44)}',
  '.viewer main[data-panning]{cursor:grabbing}',
  '.viewer section{position:absolute;inset:0;padding:0}.viewer section[hidden],.viewer h2{display:none}',
  '.viewer section>div,.viewer section svg{width:100%;height:100%;overflow:hidden}',
  '}',
  '.frames rect{fill:none;stroke:light-dark(#5b5bd6,#8f8ff0);stroke-width:2px;vector-effect:non-scaling-stroke;pointer-events:none}',
  '.frames .new{stroke:light-dark(#1a7f45,#5cc98a)}.frames .changed{stroke:light-dark(#b45f06,#f0a955)}.frames :is(.new,.changed){stroke-dasharray:6 4}',
  '@media print{section{break-after:page}}',
].join('');
/** The style sheet of an HTML file with a drawing. `.viewer` is there once its script runs. */
export const VIEWER_STYLE = [
  SHEET_STYLE,
  'body{margin:0;font:14px/1.5 system-ui,sans-serif;background:Canvas;color:CanvasText}',
  'header,nav{display:flex;flex-wrap:wrap;gap:.25rem 1rem;align-items:center;padding:.5rem 1rem}',
  'h1{flex:1;min-width:6em;margin:0;overflow:hidden;font-size:1rem;text-overflow:ellipsis;white-space:nowrap}',
  'header>a{padding:0 .5rem;font-size:1.25rem;line-height:2rem;color:inherit;text-decoration:none}',
  '.tools{display:flex;flex-wrap:wrap;gap:.25rem;align-items:center}',
  '.tools :is(button,input){box-sizing:border-box;min-width:2rem;height:2rem;padding:0 .5rem;font:inherit;color:inherit;background:none;border:1px solid light-dark(#d0d0d8,#4a4a55);border-radius:6px}',
  '.tools button:hover,nav a:hover{background:light-dark(#f0f0f4,#33333c)}',
  '.tools input{flex:1 1 7em;width:7em;max-width:14em}',
  ':focus-visible{outline:2px solid light-dark(#5b5bd6,#8f8ff0);outline-offset:-2px}',
  '@media screen{',
  '.viewer body{display:flex;flex-direction:column;height:100dvh}',
  '.viewer :is(header,nav){flex:none}',
  '.viewer main:fullscreen{background:Canvas;border:0}',
  '.viewer nav{flex-wrap:nowrap;gap:.25rem;overflow-x:auto;white-space:nowrap}',
  '.viewer nav a{padding:.25rem .75rem;color:inherit;text-decoration:none;border-radius:6px}',
  '.viewer nav a[aria-current]{font-weight:600;background:light-dark(#e6e6fa,#3b3b6b)}',
  '}',
  '@media print{.tools,nav{display:none}}',
].join('');
