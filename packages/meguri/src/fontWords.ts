/** The words for choosing a font. */
export type FontWords = {
  font: string;
  /** Kinds of fonts, of which the device takes its own. */
  fonts: { serif: string; monospace: string };
  fontMenu: string;
  openFont: string;
  askFonts: string;
  bringFont: (family: string) => string;
  removeFont: (family: string) => string;
  noFont: string;
  noFonts: string;
  /** A font that is not in the list. */
  otherFont: string;
  fontFrom: string;
  fontPlaces: { device: string; google: string; web: string };
  fontName: string;
  fontAddress: string;
  useFont: string;
  fontRefused: string;
  /** The fonts of a drawing that come from another site. */
  webFonts: string;
  webFontsAsked: (hosts: string) => string;
  loadWebFonts: string;
  webFontsMissing: (names: string) => string;
  /** For a font that came with the letters of the drawing only. */
  fontIsCut: (family: string) => string;
  fontLacks: (letters: string) => string;
  /** For one that its maker does not let others have. */
  fontIsBarred: (family: string) => string;
};

export const FONT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', FontWords>> = {
  en: {
    font: 'Font',
    fonts: { serif: 'Serif', monospace: 'Monospaced' },
    fontMenu: 'More about the font',
    openFont: 'Open a font file…',
    askFonts: 'List the fonts of this computer',
    bringFont: (family) => `Put “${family}” into the drawing`,
    removeFont: (family) => `Take “${family}” out of the drawing`,
    noFont: 'The file cannot be used. TTF, OTF, WOFF and WOFF2 files of up to 30 MB can.',
    noFonts:
      'The browser did not tell the fonts of this computer. You can open a font file instead.',
    otherFont: 'Another font…',
    fontFrom: 'Where it is',
    fontPlaces: { device: 'On this device', google: 'Google Fonts', web: 'At a web address' },
    fontName: 'Name of the font',
    fontAddress: 'Address of the font',
    useFont: 'Use this font',
    fontRefused: 'It takes a name, and an address that begins with https://.',
    webFonts: 'Fonts from the web',
    webFontsAsked: (hosts) =>
      `This drawing is written in fonts from ${hosts}. To load them, the browser asks that site.`,
    loadWebFonts: 'Load the fonts',
    webFontsMissing: (names) => `Could not be loaded: ${names}`,
    fontIsCut: (family) =>
      `“${family}” came with only the letters that were in the drawing. Others are in another font until you open the file of the font.`,
    fontLacks: (letters) => `Not in it: ${letters}`,
    fontIsBarred: (family) =>
      `The file of “${family}” says that it may not be passed on. Links, SVG and HTML come without it; a PNG shows its letters.`,
  },
  ja: {
    font: 'フォント',
    fonts: { serif: '明朝体', monospace: '等幅' },
    fontMenu: 'フォントのメニュー',
    openFont: 'フォントのファイルを開く…',
    askFonts: 'このパソコンのフォントを並べる',
    bringFont: (family) => `「${family}」を図に入れる`,
    removeFont: (family) => `「${family}」を図から外す`,
    noFont: 'このファイルは使えません。30 MB までの TTF、OTF、WOFF、WOFF2 が使えます。',
    noFonts: 'このパソコンのフォントを読めませんでした。代わりに、フォントのファイルを開けます。',
    otherFont: 'ほかのフォント…',
    fontFrom: 'フォントのある場所',
    fontPlaces: { device: 'この端末', google: 'Google Fonts', web: 'Web のアドレス' },
    fontName: 'フォントの名前',
    fontAddress: 'フォントのアドレス',
    useFont: 'このフォントを使う',
    fontRefused: '名前と、https:// で始まるアドレスを入れてください。',
    webFonts: 'Web のフォント',
    webFontsAsked: (hosts) =>
      `この図は ${hosts} のフォントを使っています。読み込むと、ブラウザーがそのサイトに接続します。`,
    loadWebFonts: 'フォントを読み込む',
    webFontsMissing: (names) => `読み込めませんでした: ${names}`,
    fontIsCut: (family) =>
      `「${family}」は、図にあった字だけが入っています。ほかの字は別のフォントになります。フォントのファイルを開くと、全部の字を使えます。`,
    fontLacks: (letters) => `入っていない字: ${letters}`,
    fontIsBarred: (family) =>
      `「${family}」には、配ってはいけないと書いてあります。リンク、SVG、HTML には入れません。PNG には、この字のまま出ます。`,
  },
  zh: {
    font: '字体',
    fonts: { serif: '衬线', monospace: '等宽' },
    fontMenu: '字体菜单',
    openFont: '打开字体文件…',
    askFonts: '列出这台电脑的字体',
    bringFont: (family) => `将“${family}”放入图中`,
    removeFont: (family) => `从图中移除“${family}”`,
    noFont: '无法使用此文件。支持不超过 30 MB 的 TTF、OTF、WOFF 和 WOFF2。',
    noFonts: '无法读取这台电脑的字体。可以改为打开字体文件。',
    otherFont: '其他字体…',
    fontFrom: '字体来源',
    fontPlaces: { device: '此设备', google: 'Google Fonts', web: '网址' },
    fontName: '字体名称',
    fontAddress: '字体的网址',
    useFont: '使用此字体',
    fontRefused: '请输入名称，以及以 https:// 开头的网址。',
    webFonts: '网络字体',
    webFontsAsked: (hosts) => `此图使用 ${hosts} 的字体。加载时，浏览器会连接该网站。`,
    loadWebFonts: '加载字体',
    webFontsMissing: (names) => `无法加载：${names}`,
    fontIsCut: (family) =>
      `“${family}”只包含图中原有的文字，其他文字会显示为别的字体。打开字体文件后即可使用全部文字。`,
    fontLacks: (letters) => `其中没有的文字：${letters}`,
    fontIsBarred: (family) =>
      `“${family}”的文件注明不得分发。链接、SVG 和 HTML 不会包含它；PNG 仍显示该字体的文字。`,
  },
};
