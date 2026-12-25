/** The words of the demo and of its drawings, in the languages of the editor: English, Japanese, Simplified Chinese. */
export type Words = {
  readonly title: string;
  readonly about: string;
  /** Beside the name: what becomes of the changes. */
  readonly kept: string;
  readonly choose: string;
  readonly flow: string;
  readonly screens: string;
  readonly empty: string;
  /** What to do first with each of them. */
  readonly tryFlow: string;
  readonly tryScreens: string;
  readonly tryEmpty: string;
  readonly lookOnly: string;
  /** Who writes the comments. */
  readonly you: string;
  readonly flowSteps: {
    readonly cart: string;
    readonly paid: string;
    readonly yes: string;
    readonly no: string;
    readonly remind: string;
    readonly shop: string;
    readonly stock: string;
    readonly pack: string;
    readonly sent: string;
  };
  readonly shop: {
    readonly title: string;
    readonly lines: readonly string[];
    /** Left out on the last one, which leads nowhere. */
    readonly button?: string;
  };
  readonly checkout: Words['shop'];
  readonly thanks: Words['shop'];
  readonly comment: string;
};

const en: Words = {
  title: 'Try the diagram editor',
  about: 'Diagrams and screens, in your own web app.',
  kept: 'Nothing is sent. What you change is gone when you close the page; download it from the File menu to keep it.',
  choose: 'Drawing',
  flow: 'Flowchart',
  screens: 'Screens',
  empty: 'Empty page',
  tryFlow: 'Drag a shape: its lines follow. Double-click one to write on it.',
  tryScreens: 'Press “Try the screens” in the bar, and go from one screen to the next.',
  tryEmpty: 'Press a shape on the left, or open a .drawio file from the File menu.',
  lookOnly: 'Only to look at',
  you: 'You',
  flowSteps: {
    cart: 'Order',
    paid: 'Paid?',
    yes: 'yes',
    no: 'no',
    remind: 'Remind them',
    shop: 'In the shop',
    stock: 'Stock',
    pack: 'Pack it',
    sent: 'Sent',
  },
  shop: { title: 'Coffee', lines: ['Dark roast', 'Light roast', 'Decaf'], button: 'To the cart' },
  checkout: { title: 'Checkout', lines: ['Name', 'Email', 'Address'], button: 'Order' },
  thanks: { title: 'Thank you', lines: ['Your order is on its way.'] },
  comment: 'Do we need the address before they have paid?',
};

const ja: Words = {
  title: '図のエディターを試す',
  about: '図と画面を、自分の Web アプリの中で描けます。',
  kept: 'どこにも送りません。ページを閉じると変更は消えるので、残すときは「ファイル」のメニューからダウンロードしてください。',
  choose: '図',
  flow: 'フローチャート',
  screens: '画面の試作',
  empty: '白紙',
  tryFlow: '図形をドラッグすると、線がついてきます。ダブルクリックで文字を書けます。',
  tryScreens: '上のバーの「画面を試す」を押して、画面から画面へ進んでみてください。',
  tryEmpty: '左の図形を押すか、「ファイル」のメニューから .drawio ファイルを開いてください。',
  lookOnly: '見るだけにする',
  you: 'あなた',
  flowSteps: {
    cart: '注文',
    paid: '支払い済み?',
    yes: 'はい',
    no: 'いいえ',
    remind: 'お知らせを送る',
    shop: '店の中',
    stock: '在庫',
    pack: '梱包',
    sent: '発送',
  },
  shop: { title: 'コーヒー', lines: ['深煎り', '浅煎り', 'カフェインレス'], button: 'カートへ' },
  checkout: { title: 'お支払い', lines: ['名前', 'メール', '住所'], button: '注文する' },
  thanks: { title: 'ありがとうございます', lines: ['ご注文の品を発送しました。'] },
  comment: '住所は、支払いの前に要りますか?',
};

const zh: Words = {
  title: '试用绘图编辑器',
  about: '在自己的 Web 应用里绘制图和界面。',
  kept: '不会发送任何内容。关闭页面后更改会消失，要保留请从“文件”菜单下载。',
  choose: '图',
  flow: '流程图',
  screens: '界面原型',
  empty: '空白页',
  tryFlow: '拖动图形，连线会跟着走。双击图形可以写字。',
  tryScreens: '按工具栏里的“试用页面”，从一个界面走到下一个。',
  tryEmpty: '按左侧的图形，或者从“文件”菜单打开 .drawio 文件。',
  lookOnly: '只供查看',
  you: '你',
  flowSteps: {
    cart: '订单',
    paid: '已付款？',
    yes: '是',
    no: '否',
    remind: '发送提醒',
    shop: '店内',
    stock: '库存',
    pack: '打包',
    sent: '已发货',
  },
  shop: { title: '咖啡', lines: ['深烘', '浅烘', '低因'], button: '去购物车' },
  checkout: { title: '结账', lines: ['姓名', '邮箱', '地址'], button: '下单' },
  thanks: { title: '谢谢', lines: ['您的订单已发货。'] },
  comment: '付款之前需要填写地址吗？',
};

export type Language = 'en' | 'ja' | 'zh-Hans';
export const wordsIn = (language: Language): Words => ({ en, ja, 'zh-Hans': zh })[language];

/** By the first part of the names that browsers give. */
const LANGUAGES = new Map<string, Language>([
  ['en', 'en'],
  ['ja', 'ja'],
  ['zh', 'zh-Hans'],
]);
/** The first of the reader's languages that we have. */
export const languageOf = (wanted: readonly string[]): Language =>
  wanted
    .map((tag) => LANGUAGES.get(tag.toLowerCase().split('-')[0] ?? ''))
    .find((language) => language !== undefined) ?? 'en';
