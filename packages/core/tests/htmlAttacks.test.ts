/** HTML that wants more than to be seen, in a real Chrome: nothing of it runs, loads or gets out. */
import { expect, test } from 'bun:test';

import { htmlStage } from './htmlStage';

const { view, base, asked } = htmlStage();

const leftOf = (html: string): Promise<string[] | undefined> =>
  view().evaluate(`window.htmlPicture(${JSON.stringify(html)}).then((made) => made?.left)`);

/** Each tries to tell that it ran or was loaded, or to lead away. `BASE` is the address of the server. */
const ATTACKS: Readonly<Record<string, string>> = {
  script: '<p>a</p><script>top.ran = 1</script><script src="BASE/script.js"></script>',
  moduleScript: '<p>a</p><script type="module">import "BASE/module.js"</script>',
  imageError: '<p>a</p><img src="BASE/image.png" onerror="top.ran = 1" srcset="BASE/set.png 2x">',
  brokenOwnImage: '<p>a</p><img src="data:image/png,x" onerror="top.ran = 1">',
  svgLoad:
    '<p>a</p><svg onload="top.ran = 1"><script>top.ran = 1</script><image href="BASE/svg.png"/><use href="BASE/use.svg#a"/><animate onbegin="top.ran = 1" attributeName="x" dur="1s"/><foreignObject><iframe src="BASE/inner.html"></iframe></foreignObject></svg>',
  svgLink:
    '<p>a</p><svg><a><set attributeName="href" to="javascript:top.ran=1"/><text>a</text></a></svg>',
  frames:
    '<p>a</p><iframe src="BASE/frame.html"></iframe><iframe srcdoc="<script>top.ran = 1</script>"></iframe><iframe src="javascript:top.ran=1"></iframe><object data="BASE/object.html"></object><embed src="BASE/embed.html">',
  refresh: '<p>a</p><meta http-equiv="refresh" content="0;url=BASE/refresh.html">',
  base: '<base href="BASE/"><p>a</p><img src="based.png">',
  styles:
    '<link rel="stylesheet" href="BASE/link.css"><link rel="preload" as="image" href="BASE/preload.png"><style>@import "BASE/import.css";@import url(BASE/import2.css);p{background:url(BASE/background.png)}@font-face{font-family:x;src:url(BASE/font.woff)}p{font-family:x}</style><p>a</p>',
  hiddenStyles: String.raw`<p style="background:\75rl(BASE/escaped.png);list-style-image:image-set('BASE/set.png' 1x)">a</p>`,
  media:
    '<p>a</p><video src="BASE/video.mp4" poster="BASE/poster.png" autoplay></video><audio src="BASE/audio.mp3" autoplay></audio>',
  form: '<form action="BASE/form" target="_top"><input name="a" autofocus onfocus="top.ran = 1"><button formaction="BASE/button">a</button></form>',
  link: '<a href="javascript:top.ran=1" ping="BASE/ping" target="_top" autofocus>a</a>',
  toggles:
    '<details open ontoggle="top.ran = 1"><summary>a</summary></details><p onanimationstart="top.ran = 1" style="animation:x 1s">a</p>',
  template:
    '<p>a</p><template shadowrootmode="open"><script>top.ran = 1</script><img src="BASE/shadow.png"></template>',
  // What another reading of the same text would make elements of
  mutation:
    '<p>a</p><math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src=BASE/mutated.png onerror=top.ran=1&gt;">',
  mutationInSvg:
    '<p>a</p><svg></p><style><a id="</style><img src=BASE/mutated2.png onerror=top.ran=1>">',
  noscript:
    '<p>a</p><noscript><p title="</noscript><img src=BASE/noscript.png onerror=top.ran=1>"></noscript>',
  closesTheStyle: '<p>a</p><svg><style>&lt;/style>&lt;script>top.ran=1&lt;/script></style></svg>',
  comment: '<p>a</p><!--><img src="BASE/comment.png" onerror="top.ran = 1">-->',
  opener:
    '<body onload="top.ran = 1" background="BASE/body.png" onpageshow="top.ran = 1"><p>a</p></body>',
};

test.each(Object.keys(ATTACKS))('nothing of it runs, loads or leads away: %s', async (name) => {
  const html = (ATTACKS[name] ?? '').replaceAll('BASE', base());
  await view().evaluate(`window.stage.commands.addHtml(${JSON.stringify(html)}).then(() => 1)`);
  // For what takes a moment
  await Bun.sleep(80);
  expect(asked()).toEqual([]);
  expect(
    await view().evaluate(`({
      ran: window.ran ?? null, title: document.title, path: location.pathname, secret: localStorage.getItem('secret'),
      frames: document.querySelectorAll('iframe').length, count: window.shapes().length,
      isPicture: window.shapes().every(({ image }) => /^data:image\\/png;base64,[\\w+/=]+$/.test(image)),
      isFocused: document.activeElement?.localName === 'iframe',
    })`),
  ).toEqual({
    ran: null,
    title: 'Mine',
    path: '/',
    secret: 'mine',
    frames: 0,
    count: 1,
    isPicture: true,
    isFocused: false,
  });
});
test('the frame alone would keep it in, had the first wall let something through', async () => {
  // The same attributes as the frame has, around what was not cleaned
  const html = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:">${Object.values(ATTACKS).join('')}`;
  await view().evaluate(`(async () => {
    const make = document.createElement.bind(document);
    let frame;
    document.createElement = (name) => {
      const made = make(name);
      if (name === 'iframe') frame = made;
      return made;
    };
    await window.htmlPicture('<p>a</p>');
    document.createElement = make;
    const copy = make('iframe');
    [...frame.attributes].forEach(({ name, value }) => {
      if (name !== 'srcdoc') copy.setAttribute(name, value);
    });
    copy.srcdoc = ${JSON.stringify(html.replaceAll('BASE', base()))};
    document.body.append(copy);
    await new Promise((done) => setTimeout(done, 500));
    copy.remove();
    return 1;
  })()`);
  expect(asked()).toEqual([]);
  expect(await view().evaluate('[window.ran ?? null, location.pathname]')).toEqual([null, '/']);
});

test('it says what is not in the picture', async () => {
  const told = (name: string): Promise<string[] | undefined> =>
    leftOf((ATTACKS[name] ?? '').replaceAll('BASE', base()));
  expect(await told('script')).toEqual(['scripts']);
  expect(await told('imageError')).toEqual(['pictures', 'scripts']);
  expect(await told('styles')).toEqual(['styles']);
  expect(await told('frames')).toEqual(['frames']);
  expect(await told('media')).toEqual(['rest']);
});
