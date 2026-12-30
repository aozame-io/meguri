/** The words of drawings in links. */
export type LinkWords = {
  /** Who writes the comments, beside an AI that answers them with its own name. */
  readonly person: string;
  /** The link was cut off, or changed on its way. */
  readonly badLink: string;
  /** There is more in a file or a link than can be opened. */
  readonly tooLarge: string;
  /** A file of an old program for the office, or one with a password. */
  readonly tooOld: string;
  /** Above a drawing that came with a link. */
  readonly fromLink: string;
  /** The button, and the window that makes a link. */
  readonly share: string;
  readonly link: string;
  /** In place of it, once the link is on the clipboard. */
  readonly linkCopied: string;
  /** The button that shows the other apps of a phone. */
  readonly sendLink: string;
  readonly aboutLink: string;
  readonly linkField: string;
  readonly copyLink: string;
  readonly copied: string;
  readonly close: string;
  readonly longLink: string;
  /** In place of the link. */
  readonly tooLong: string;
  /** The same where fonts are in it whole. */
  readonly fontsTooLong: (names: string) => string;
  /** Fonts that did not come along. */
  readonly fontsLeft: (names: string) => string;
};

const en: LinkWords = {
  person: 'Person',
  badLink:
    'This link is not whole, so its diagram could not be opened. Ask for the link once more, or for the diagram as a file.',
  tooLarge:
    'This file is too large. It can have 500 MB, 2 million shapes and lines, and a table of 500,000 rows and 2 million cells.',
  tooOld:
    'This file is of an old form (.vsd, .ppt, .xls), or has a password. Save it as .vsdx, .pptx or .xlsx in the program that it is from, and open that.',
  fromLink:
    'A diagram made with meguri. Press a shape twice to change its text, and “Share” to send your version back.',
  share: 'Share',
  link: 'Share a link',
  linkCopied: 'The link is copied',
  sendLink: 'Send with another app',
  aboutLink:
    'Paste it into a chat or a mail. Everyone who has the link can see all pages and comments. After a change, share once more: this link stays as it is.',
  linkField: 'Link',
  copyLink: 'Copy the link',
  copied: 'Copied',
  close: 'Close',
  longLink:
    'This link is long, and some chats cut off a long link. Try it once, or send the diagram as a file.',
  tooLong:
    'This diagram is too large for a link. Diagrams with pictures or many different letters in a font of their own often are. Save it as a file and send that instead.',
  fontsTooLong: (names) =>
    `This diagram is too large for a link, as all of ${names} is in it: the font may not be cut down to the letters in use, or cannot be. Save it as a file and send that instead.`,
  fontsLeft: (names) =>
    `Not in the link: ${names}. The file of the font says that it may not be passed on, so others see another font there.`,
};
const ja: LinkWords = {
  person: '人',
  badLink:
    'リンクが途中で切れているか、壊れているため、図を開けませんでした。もう一度リンクを送ってもらうか、ファイルでもらってください。',
  tooLarge:
    'このファイルは大きすぎます（上限は 500 MB、図形と線 200 万個、表 50 万行・200 万セル）。',
  tooOld:
    '古い形式（.vsd、.ppt、.xls）か、パスワードの付いたファイルは開けません。元のソフトで .vsdx、.pptx、.xlsx にして保存してから、開いてください。',
  fromLink: 'meguri の図が届きました。2 回押すと文字を直せます。直した図は「共有」で返せます。',
  share: '共有',
  link: 'リンクで見せる',
  linkCopied: 'リンクをコピーしました',
  sendLink: 'ほかのアプリで送る',
  aboutLink:
    'チャットやメールに貼り付けて送れます。リンクを知っている人はだれでも、すべてのページとコメントを見られます。図を変えたら、もう一度共有してください。',
  linkField: 'リンク',
  copyLink: 'リンクをコピー',
  copied: 'コピーしました',
  close: '閉じる',
  longLink:
    '長いリンクなので、チャットによっては途中で切れることがあります。一度試すか、図をファイルで送ってください。',
  tooLong:
    'この図は大きすぎて、リンクに入りません。画像の入った図や、入れたフォントで何種類もの字を書いた図でよくあります。ファイルに保存して、そのファイルを送ってください。',
  fontsTooLong: (names) =>
    `この図は大きすぎて、リンクに入りません。使っている字だけに絞れないフォント（${names}）が、丸ごと入っているためです。ファイルに保存して、そのファイルを送ってください。`,
  fontsLeft: (names) =>
    `リンクに入れなかったフォント: ${names}。配ってはいけないとフォントに書いてあるため、開いた人には別のフォントで見えます。`,
};
const zh: LinkWords = {
  person: '人',
  badLink: '此链接不完整或已损坏，无法打开其中的图。请对方重新发送链接，或者发送文件。',
  tooLarge: '此文件太大（上限为 500 MB，200 万个图形和连线，表格 50 万行、200 万个单元格）。',
  tooOld:
    '无法打开旧格式（.vsd、.ppt、.xls）或带密码的文件。请在原来的程序中另存为 .vsdx、.pptx 或 .xlsx 后再打开。',
  fromLink: '收到一张 meguri 的图。点按两次可以修改文字，改好后点按“分享”发回给对方。',
  share: '分享',
  link: '用链接分享',
  linkCopied: '已复制链接',
  sendLink: '用其他应用发送',
  aboutLink:
    '可以粘贴到聊天或邮件中。知道链接的人都可以看到所有页面和评论。更改图之后，请重新分享。',
  linkField: '链接',
  copyLink: '复制链接',
  copied: '已复制',
  close: '关闭',
  longLink: '这个链接很长，有些聊天软件会把它截断。请先试一下，或者把图作为文件发送。',
  tooLong:
    '这张图太大，放不进链接。含有图片，或用自带字体写了很多不同文字的图常会如此。请保存为文件，然后发送该文件。',
  fontsTooLong: (names) =>
    `这张图太大，放不进链接，因为其中包含完整的字体（${names}），无法只保留用到的文字。请保存为文件，然后发送该文件。`,
  fontsLeft: (names) =>
    `未放入链接的字体：${names}。字体文件注明不得分发，因此其他人看到的会是别的字体。`,
};
export const linkWords = { en, ja, zh };
