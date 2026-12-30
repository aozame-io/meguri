/** The words of drawings in links. */
export type LinkWords = {
  /** The link was cut off, or changed on its way. */
  readonly badLink: string;
  /** Above a drawing that came with a link. */
  readonly fromLink: string;
};

const en: LinkWords = {
  badLink:
    'This link is not whole, so its diagram could not be opened. Ask for the link once more, or for the diagram as a file.',
  fromLink:
    'This diagram came with a link. You can look around and change it: with the first change, it becomes a diagram of your own. The one in the link stays as it is.',
};
const ja: LinkWords = {
  badLink:
    'リンクが途中で切れているか、壊れているため、図を開けませんでした。もう一度リンクを送ってもらうか、ファイルでもらってください。',
  fromLink:
    'リンクで届いた図です。自由に見たり、変えたりできます。変更すると、あなたの図として一覧に残ります。リンクの図は変わりません。',
};
const zh: LinkWords = {
  badLink: '此链接不完整或已损坏，无法打开其中的图。请对方重新发送链接，或者发送文件。',
  fromLink:
    '这是通过链接收到的图，可以随意查看和更改。更改后，它会作为你自己的图保存在列表中，链接中的图不会改变。',
};
export const linkWords = { en, ja, zh };
