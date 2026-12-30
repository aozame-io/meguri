import type {
  Entrance,
  SlideLayout,
  Slot,
  ThemeColor,
  ThemeFonts,
  ThemeName,
} from '@meguri-dev/core';
import type { SlideSize } from '@meguri-dev/core/internal';

/** The words about slides, in each language. */
export type SlideWords = {
  /** The tab with the list of the slides. */
  slides: string;
  slide: string;
  /** The item of the File menu that begins with slides. */
  makeSlides: string;
  addSlide: string;
  slideName: (number: number) => string;
  /** A slide in the list, for screen readers. */
  slideLabel: (at: number, title: string) => string;
  slideMenu: string;
  slideSize: string;
  slideSizes: Readonly<Record<SlideSize, string>>;
  /** A size that a file brought. */
  otherSize: (width: number, height: number) => string;
  slideLayout: string;
  slideLayouts: Readonly<Record<SlideLayout, string>>;
  /** What an empty place on a slide says while it is edited. */
  slidePrompts: Readonly<Record<Slot, string>>;
  /** Puts a page of the drawing on the slide, as a picture that stays like it. */
  showDiagram: string;
  /** Above what is said of such a picture. */
  shownPage: string;
  shownPageHint: string;
  openShownPage: string;
  /** The window for the text of a whole talk. */
  slidesFrom: string;
  slidesText: string;
  slidesTextHint: string;
  unreadSlides: string;
  /** A picture or a page that the text names is not in the drawing. */
  noSuchPage: (address: string) => string;
  blankSlide: string;
  theme: string;
  /** All that are offered, for screen readers. */
  themes: string;
  themeNames: Readonly<Record<ThemeName, string>>;
  /** What its colors are called among the styles. */
  themeColors: Readonly<Record<ThemeColor, string>>;
  themeFonts: Readonly<Record<keyof ThemeFonts, string>>;
  /** What comes up later than the slide. */
  entrance: string;
  entersAs: string;
  entrances: Readonly<Record<Entrance['as'] | 'none', string>>;
  /** The chosen things do not all come in the same way. */
  entersMixed: string;
  entersAt: (turn: number, turns: number) => string;
  enterEarlier: string;
  enterLater: string;
  entersTogether: string;
};

export const SLIDE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', SlideWords>> = {
  en: {
    slides: 'Slides',
    slide: 'Slide',
    makeSlides: 'Make slides',
    addSlide: 'Add a slide',
    slideName: (number) => `Slide ${String(number)}`,
    slideLabel: (at, title) => `Slide ${String(at)}: ${title}`,
    slideMenu: 'More for this slide',
    slideSize: 'Size',
    slideSizes: { wide: 'Wide (16:9)', standard: 'Standard (4:3)' },
    otherSize: (width, height) => `${String(width)} × ${String(height)}`,
    slideLayout: 'Change the layout',
    slideLayouts: {
      cover: 'Title slide',
      section: 'Section',
      content: 'Title and text',
      columns: 'Two columns',
      title: 'Title only',
      statement: 'One sentence',
      blank: 'Blank',
    },
    slidePrompts: { title: 'Add a title', subtitle: 'Add a subtitle', body: 'Add text' },
    showDiagram: 'Show a page of this drawing',
    shownPage: 'A page of this drawing',
    shownPageHint: 'It is drawn anew when that page is changed.',
    openShownPage: 'Open the page',
    slidesFrom: 'Write a talk',
    slidesText: 'The talk in Markdown',
    slidesTextHint:
      'Three dashes begin the next slide. Lists, tables and diagrams of Mermaid are drawn, ![](#Page) shows a page of this drawing, and <!-- --> is a note for the speaker.',
    unreadSlides: 'No slides can be made of this text.',
    noSuchPage: (address) => `This drawing has no page “${address}”.`,
    blankSlide: 'Begin with an empty slide',
    theme: 'Theme',
    themes: 'Colors and fonts',
    themeNames: {
      plain: 'Plain',
      night: 'Night',
      forest: 'Forest',
      sea: 'Sea',
      dusk: 'Dusk',
      graphite: 'Graphite',
    },
    themeColors: {
      paper: 'Paper',
      ink: 'Text',
      title: 'Title',
      accent1: 'Accent 1',
      accent2: 'Accent 2',
      accent3: 'Accent 3',
      accent4: 'Accent 4',
    },
    themeFonts: { title: 'Title font', body: 'Text font' },
    entrance: 'Coming up',
    entersAs: 'How',
    entrances: { none: 'There at once', once: 'Appear', fade: 'Fade in', rise: 'Rise' },
    entersMixed: 'Different',
    entersAt: (turn, turns) => `Turn ${String(turn)} of ${String(turns)}`,
    enterEarlier: 'Come earlier',
    enterLater: 'Come later',
    entersTogether: 'Together with others',
  },
  ja: {
    slides: 'スライド',
    slide: 'スライド',
    makeSlides: 'スライドを作る',
    addSlide: 'スライドを追加',
    slideName: (number) => `スライド ${String(number)}`,
    slideLabel: (at, title) => `${String(at)} 枚目: ${title}`,
    slideMenu: 'このスライドの操作',
    slideSize: '大きさ',
    slideSizes: { wide: 'ワイド（16:9）', standard: '標準（4:3）' },
    otherSize: (width, height) => `${String(width)} × ${String(height)}`,
    slideLayout: '型を変える',
    slideLayouts: {
      cover: '表紙',
      section: '章の区切り',
      content: '見出しと本文',
      columns: '2 列',
      title: '見出しだけ',
      statement: '大きな一言',
      blank: '白紙',
    },
    slidePrompts: { title: '見出しを入力', subtitle: '小見出しを入力', body: '本文を入力' },
    showDiagram: 'この図のページを載せる',
    shownPage: 'この図のページ',
    shownPageHint: '元のページを直すと、ここも変わります。',
    openShownPage: '元のページを開く',
    slidesFrom: '発表を書く',
    slidesText: '発表の下書き（Markdown）',
    slidesTextHint:
      '--- で次のスライドへ進みます。箇条書き、表、Mermaid の図はそのまま描きます。![](#ページ名) でこの図のページを載せ、<!-- --> は発表者のメモになります。',
    unreadSlides: 'この文章からはスライドを作れません。',
    noSuchPage: (address) => `「${address}」というページは、この図にありません。`,
    blankSlide: '白紙のスライドから始める',
    theme: 'テーマ',
    themes: '色とフォント',
    themeNames: {
      plain: 'シンプル',
      night: '夜',
      forest: '森',
      sea: '海',
      dusk: '夕暮れ',
      graphite: '黒鉛',
    },
    themeColors: {
      paper: '背景',
      ink: '文字',
      title: '見出し',
      accent1: '差し色 1',
      accent2: '差し色 2',
      accent3: '差し色 3',
      accent4: '差し色 4',
    },
    themeFonts: { title: '見出しのフォント', body: '本文のフォント' },
    entrance: '順番に出す',
    entersAs: '出かた',
    entrances: {
      none: 'はじめから出す',
      once: 'ぱっと出る',
      fade: 'ふわっと出る',
      rise: '下から出る',
    },
    entersMixed: 'ばらばら',
    entersAt: (turn, turns) => `${String(turns)} 回中 ${String(turn)} 回目に出る`,
    enterEarlier: '先に出す',
    enterLater: '後に出す',
    entersTogether: 'ほかのものと一緒に出す',
  },
  zh: {
    slides: '幻灯片',
    slide: '幻灯片',
    makeSlides: '制作幻灯片',
    addSlide: '添加幻灯片',
    slideName: (number) => `幻灯片 ${String(number)}`,
    slideLabel: (at, title) => `第 ${String(at)} 张：${title}`,
    slideMenu: '此幻灯片的操作',
    slideSize: '大小',
    slideSizes: { wide: '宽屏（16:9）', standard: '标准（4:3）' },
    otherSize: (width, height) => `${String(width)} × ${String(height)}`,
    slideLayout: '更改版式',
    slideLayouts: {
      cover: '封面',
      section: '章节页',
      content: '标题和正文',
      columns: '两栏',
      title: '仅标题',
      statement: '一句话',
      blank: '空白',
    },
    slidePrompts: { title: '输入标题', subtitle: '输入副标题', body: '输入正文' },
    showDiagram: '显示此图的页面',
    shownPage: '此图的页面',
    shownPageHint: '修改原页面后，这里也会随之更新。',
    openShownPage: '打开原页面',
    slidesFrom: '撰写演示',
    slidesText: '演示草稿（Markdown）',
    slidesTextHint:
      '用 --- 开始下一张幻灯片。列表、表格和 Mermaid 图会直接绘制，![](#页面名) 显示此图的页面，<!-- --> 是演讲者备注。',
    unreadSlides: '无法用这段文字制作幻灯片。',
    noSuchPage: (address) => `此图中没有名为“${address}”的页面。`,
    blankSlide: '从空白幻灯片开始',
    theme: '主题',
    themes: '颜色和字体',
    themeNames: {
      plain: '简洁',
      night: '夜晚',
      forest: '森林',
      sea: '海洋',
      dusk: '黄昏',
      graphite: '石墨',
    },
    themeColors: {
      paper: '背景',
      ink: '文字',
      title: '标题',
      accent1: '强调色 1',
      accent2: '强调色 2',
      accent3: '强调色 3',
      accent4: '强调色 4',
    },
    themeFonts: { title: '标题字体', body: '正文字体' },
    entrance: '依次出现',
    entersAs: '出现方式',
    entrances: { none: '一开始就显示', once: '直接出现', fade: '淡入', rise: '从下方出现' },
    entersMixed: '不一致',
    entersAt: (turn, turns) => `第 ${String(turn)} 次出现，共 ${String(turns)} 次`,
    enterEarlier: '提前出现',
    enterLater: '延后出现',
    entersTogether: '与其他内容一起出现',
  },
};
