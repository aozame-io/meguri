/** The words for comments, in each language. */
import type { Standing } from '@meguri-dev/core';

export type CommentWords = {
  /** The title of the panel, and the button that shows it. */
  comments: string;
  /** The same button, when some are not settled yet. */
  commentsOpen: (count: number) => string;
  addComment: string;
  /** Copies all that are not settled, for the chat of an AI. */
  copyComments: string;
  /** While the next press on the drawing says where. */
  commentWhere: string;
  noComments: string;
  /** The name of the field, and what is on the button that sends it. */
  commentText: string;
  sendComment: string;
  replyText: string;
  sendReply: string;
  /** What a sign on the drawing is: `Comment 2, Mika: The button is too small`. */
  commentSign: (sign: string, by: string, text: string) => string;
  settle: string;
  settled: string;
  reopen: string;
  showSettled: string;
  deleteComment: string;
  /** On the same button, once it was pressed. */
  deleteForGood: string;
  findComments: string;
  /** Whose are listed. */
  commentsOf: string;
  everybody: string;
  allPages: string;
  /** While some are there, but none that is looked for. */
  noneFound: string;
  onPage: (name: string) => string;
  editComment: string;
  keepComment: string;
  /** Behind the time of one that was put in other words. */
  edited: string;
  movePin: string;
  /** The menu beside the button that sends, with the two below. */
  sendOtherwise: string;
  sendDecision: string;
  sendObjection: string;
  /** Before what was decided, and before what speaks against it. */
  standings: Readonly<Record<Standing, string>>;
};

export const COMMENT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', CommentWords>> = {
  en: {
    comments: 'Comments',
    commentsOpen: (count) => `Comments (${String(count)} open)`,
    addComment: 'Add a comment',
    copyComments: 'Copy the open ones for the AI',
    commentWhere:
      'Press the place on the drawing that it is about. Press the button again to stop.',
    noComments: 'Nobody has said anything about this page yet.',
    commentText: 'Comment',
    sendComment: 'Add',
    replyText: 'Reply',
    sendReply: 'Send',
    commentSign: (sign, by, text) => `Comment ${sign}, ${by}: ${text}`,
    settle: 'Settle',
    settled: 'Settled',
    reopen: 'Open again',
    showSettled: 'Show settled ones',
    deleteComment: 'Delete',
    deleteForGood: 'Delete for good',
    findComments: 'Find in the comments',
    commentsOf: 'By',
    everybody: 'Everybody',
    allPages: 'On all pages',
    noneFound: 'No comment is like that.',
    onPage: (name) => `Page “${name}”`,
    editComment: 'Edit',
    keepComment: 'Save',
    edited: 'edited',
    movePin: 'A sign can be dragged to another place, or moved with the arrow keys.',
    sendOtherwise: 'Other ways to send',
    sendDecision: 'Send as the decision',
    sendObjection: 'Send as an objection',
    standings: { decision: 'Decision', objection: 'Objection' },
  },
  ja: {
    comments: 'コメント',
    commentsOpen: (count) => `コメント（未解決 ${String(count)} 件）`,
    addComment: 'コメントを書く',
    copyComments: '未解決のものをAI用にコピー',
    commentWhere:
      '図の中で、コメントを付ける場所を押してください。もう一度ボタンを押すとやめます。',
    noComments: 'このページにはまだコメントがありません。',
    commentText: 'コメント',
    sendComment: '付ける',
    replyText: '返信',
    sendReply: '送る',
    commentSign: (sign, by, text) => `コメント ${sign}、${by}: ${text}`,
    settle: '解決にする',
    settled: '解決済み',
    reopen: '未解決に戻す',
    showSettled: '解決済みも表示',
    deleteComment: '削除',
    deleteForGood: '元に戻せません。削除する',
    findComments: 'コメントを探す',
    commentsOf: '書いた人',
    everybody: '全員',
    allPages: 'すべてのページ',
    noneFound: '当てはまるコメントはありません。',
    onPage: (name) => `ページ「${name}」`,
    editComment: '直す',
    keepComment: '保存',
    edited: '直した',
    movePin: '図の上の印は、ドラッグか矢印キーで動かせます。',
    sendOtherwise: 'ほかの送り方',
    sendDecision: '決定として送る',
    sendObjection: '反対意見として送る',
    standings: { decision: '決定', objection: '反対意見' },
  },
  zh: {
    comments: '评论',
    commentsOpen: (count) => `评论（${String(count)} 条未解决）`,
    addComment: '添加评论',
    copyComments: '复制未解决的评论给 AI',
    commentWhere: '请点按图中要评论的位置。再次点按按钮可取消。',
    noComments: '本页还没有评论。',
    commentText: '评论',
    sendComment: '添加',
    replyText: '回复',
    sendReply: '发送',
    commentSign: (sign, by, text) => `评论 ${sign}，${by}：${text}`,
    settle: '标为已解决',
    settled: '已解决',
    reopen: '重新打开',
    showSettled: '显示已解决的评论',
    deleteComment: '删除',
    deleteForGood: '无法撤销，确认删除',
    findComments: '查找评论',
    commentsOf: '作者',
    everybody: '所有人',
    allPages: '所有页面',
    noneFound: '没有符合的评论。',
    onPage: (name) => `页面“${name}”`,
    editComment: '编辑',
    keepComment: '保存',
    edited: '已编辑',
    movePin: '图上的标记可以拖动，也可以用方向键移动。',
    sendOtherwise: '其他发送方式',
    sendDecision: '作为决定发送',
    sendObjection: '作为反对意见发送',
    standings: { decision: '决定', objection: '反对意见' },
  },
};
