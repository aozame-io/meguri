import type { HtmlLeftOut } from '@meguri-dev/core/internal';

/** What the editor says about HTML that is put on a page as a picture, in each language. */
export type HtmlWords = {
  /** The button in the list of shapes, and the window that it opens. */
  fromHtml: string;
  /** Other words that find it. */
  htmlFinds: string;
  htmlField: string;
  htmlHint: string;
  htmlWidth: string;
  /** As wide as what is in it, or as a window for a whole page. */
  asItNeeds: string;
  /** Opens the HTML that the chosen picture was made of. */
  editHtml: string;
  drawAgain: string;
  noHtml: string;
  /** Before the names of what is not in the picture. */
  htmlLeft: (...what: readonly string[]) => string;
  htmlLefts: Readonly<Record<HtmlLeftOut, string>>;
};

export const HTML_WORDS: Readonly<Record<'en' | 'ja' | 'zh', HtmlWords>> = {
  en: {
    fromHtml: 'Picture of HTML',
    htmlFinds: 'code css component web page button',
    htmlField: 'HTML',
    htmlHint:
      'It becomes a picture of how it looks. Put its CSS into a <style>. Scripts do not run, and nothing is loaded from other sites.',
    htmlWidth: 'Width',
    asItNeeds: 'As it needs',
    editHtml: 'Edit the HTML',
    drawAgain: 'Draw again',
    noHtml: 'There is nothing to be seen in this HTML. What a script would make is not there.',
    htmlLeft: (...what) => `Not in the picture: ${what.join(', ')}.`,
    htmlLefts: {
      scripts: 'what scripts do',
      pictures: 'pictures from other sites',
      styles: 'styles and fonts from other files',
      frames: 'other pages in it',
      rest: 'videos and sounds',
      below: 'what is further down than 5,000 px',
    },
  },
  ja: {
    fromHtml: 'HTML を画像にして入れる',
    htmlFinds: 'コード CSS 部品 コンポーネント ウェブ ページ ボタン',
    htmlField: 'HTML',
    htmlHint:
      '見た目がそのまま画像になります。CSS は <style> に入れてください。スクリプトは動かず、ほかのサイトからは何も読み込みません。',
    htmlWidth: '幅',
    asItNeeds: '中身に合わせる',
    editHtml: 'HTML を直す',
    drawAgain: '描き直す',
    noHtml: 'この HTML には、見えるものがありません。スクリプトで作る中身は出ません。',
    htmlLeft: (...what) => `画像に入らなかったもの: ${what.join('、')}`,
    htmlLefts: {
      scripts: 'スクリプトの動き',
      pictures: 'ほかのサイトの画像',
      styles: '別のファイルの CSS と書体',
      frames: '中に埋め込まれた別のページ',
      rest: '動画と音',
      below: '上から 5,000 px より下',
    },
  },
  zh: {
    fromHtml: '将 HTML 作为图片插入',
    htmlFinds: '代码 CSS 组件 网页 页面 按钮',
    htmlField: 'HTML',
    htmlHint:
      '会按显示效果变成图片。请把 CSS 写在 <style> 中。脚本不会运行，也不会从其他网站加载内容。',
    htmlWidth: '宽度',
    asItNeeds: '适应内容',
    editHtml: '编辑 HTML',
    drawAgain: '重新绘制',
    noHtml: '这段 HTML 中没有可见的内容。由脚本生成的内容不会显示。',
    htmlLeft: (...what) => `未包含在图片中：${what.join('、')}`,
    htmlLefts: {
      scripts: '脚本的效果',
      pictures: '其他网站的图片',
      styles: '其他文件中的 CSS 和字体',
      frames: '嵌入的其他页面',
      rest: '视频和声音',
      below: '距顶部 5,000 px 以下的部分',
    },
  },
};
