/** The words of drawings in links. */
export type LinkWords = {
  /** The link was cut off, or changed on its way. */
  readonly badLink: string;
  /** Above a drawing that came with a link. */
  readonly fromLink: string;
  /** The button, and the window that makes a link. */
  readonly link: string;
  readonly aboutLink: string;
  readonly linkField: string;
  readonly copyLink: string;
  readonly copied: string;
  readonly close: string;
  readonly longLink: string;
  /** In place of the link. */
  readonly tooLong: string;
};

const en: LinkWords = {
  badLink:
    'This link is not whole, so its diagram could not be opened. Ask for the link once more, or for the diagram as a file.',
  fromLink:
    'This diagram came with a link. You can look around and change it: with the first change, it becomes a diagram of your own. The one in the link stays as it is.',
  link: 'Share a link',
  aboutLink:
    'The whole diagram is in the link, with all pages and comments. It is sent to no server, and everyone who has the link can see it. What you change later is not in this link.',
  linkField: 'Link',
  copyLink: 'Copy the link',
  copied: 'Copied',
  close: 'Close',
  longLink:
    'This link is long, and some chats cut off a long link. Try it once, or send the diagram as a file.',
  tooLong:
    'This diagram is too large for a link. Diagrams with pictures often are. Save it as a file and send that instead.',
};
const ja: LinkWords = {
  badLink:
    'リンクが途中で切れているか、壊れているため、図を開けませんでした。もう一度リンクを送ってもらうか、ファイルでもらってください。',
  fromLink:
    'リンクで届いた図です。自由に見たり、変えたりできます。変更すると、あなたの図として一覧に残ります。リンクの図は変わりません。',
  link: 'リンクで見せる',
  aboutLink:
    '図の中身は、すべてのページとコメントも含めて、リンクの中に入っています。サーバーには送られません。リンクを知っている人は、だれでも図を見られます。あとで図を変えても、このリンクの図は変わりません。',
  linkField: 'リンク',
  copyLink: 'リンクをコピー',
  copied: 'コピーしました',
  close: '閉じる',
  longLink:
    '長いリンクなので、チャットによっては途中で切れることがあります。一度試すか、図をファイルで送ってください。',
  tooLong:
    'この図は大きすぎて、リンクに入りません。画像の入った図でよくあります。ファイルに保存して、そのファイルを送ってください。',
};
const zh: LinkWords = {
  badLink: '此链接不完整或已损坏，无法打开其中的图。请对方重新发送链接，或者发送文件。',
  fromLink:
    '这是通过链接收到的图，可以随意查看和更改。更改后，它会作为你自己的图保存在列表中，链接中的图不会改变。',
  link: '用链接分享',
  aboutLink:
    '整张图（包括所有页面和评论）都在链接里，不会发送到服务器。知道链接的人都可以看到这张图。之后再更改图，这个链接中的图也不会改变。',
  linkField: '链接',
  copyLink: '复制链接',
  copied: '已复制',
  close: '关闭',
  longLink: '这个链接很长，有些聊天软件会把它截断。请先试一下，或者把图作为文件发送。',
  tooLong: '这张图太大，放不进链接，含有图片的图常会如此。请保存为文件，然后发送该文件。',
};
export const linkWords = { en, ja, zh };
