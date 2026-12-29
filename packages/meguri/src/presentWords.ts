/** The words of the window that shows the pages to others, in each language. */
export type PresentWords = {
  /** The item of the File menu, and the name of the window. */
  present: string;
  /** On the button in the bar. */
  presentShort: string;
  /** Other words that find it. */
  presentFinds: string;
  previousPage: string;
  nextPage: string;
  pageOf: (at: number, count: number, name: string) => string;
  /** Fills the screen, or ends that. */
  fullScreen: string;
  presentClose: string;
  /** What the speaker wants to say, below the slide in the format panel. */
  notes: string;
  notesHint: string;
  /** Opens a window of its own with the notes, the next page and the time. */
  speakerView: string;
  /** The browser opened no window. */
  speakerBlocked: string;
  speakerNow: string;
  speakerNext: string;
  /** After the last page. */
  speakerEnd: string;
  speakerTime: string;
  speakerRestart: string;
  noNotes: string;
};

export const PRESENT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', PresentWords>> = {
  en: {
    present: 'Present the pages',
    presentShort: 'Present',
    presentFinds: 'slideshow slides show play',
    previousPage: 'Previous page',
    nextPage: 'Next page',
    pageOf: (at, count, name) => `${String(at)} of ${String(count)}: ${name}`,
    fullScreen: 'Full screen',
    presentClose: 'End',
    notes: 'Speaker notes',
    notesHint: 'Only you see them while presenting.',
    speakerView: 'Speaker view',
    speakerBlocked: 'The browser did not open the speaker view. Allow pop-ups for this page.',
    speakerNow: 'Now',
    speakerNext: 'Next',
    speakerEnd: 'This is the last page.',
    speakerTime: 'Time',
    speakerRestart: 'Start the time again',
    noNotes: 'No notes for this page.',
  },
  ja: {
    present: 'ページを発表する',
    presentShort: '発表',
    presentFinds: 'スライドショー プレゼン 再生 上映',
    previousPage: '前のページ',
    nextPage: '次のページ',
    pageOf: (at, count, name) => `${String(count)} 枚中 ${String(at)} 枚目「${name}」`,
    fullScreen: '画面いっぱいに表示',
    presentClose: '発表を終える',
    notes: '発表者のメモ',
    notesHint: '発表中は、自分だけに見えます。',
    speakerView: '発表者用の画面',
    speakerBlocked:
      'ブラウザーが発表者用の画面を開けませんでした。このページのポップアップを許可してください。',
    speakerNow: 'いま',
    speakerNext: '次',
    speakerEnd: '最後のページです。',
    speakerTime: '経過時間',
    speakerRestart: '時間を最初から計る',
    noNotes: 'このページのメモはありません。',
  },
  zh: {
    present: '演示页面',
    presentShort: '演示',
    presentFinds: '幻灯片 放映 播放',
    previousPage: '上一页',
    nextPage: '下一页',
    pageOf: (at, count, name) => `第 ${String(at)} 页，共 ${String(count)} 页：${name}`,
    fullScreen: '全屏',
    presentClose: '结束演示',
    notes: '演讲者备注',
    notesHint: '演示时只有您能看到。',
    speakerView: '演讲者视图',
    speakerBlocked: '浏览器没有打开演讲者视图。请允许此页面弹出窗口。',
    speakerNow: '当前',
    speakerNext: '下一页',
    speakerEnd: '这是最后一页。',
    speakerTime: '已用时间',
    speakerRestart: '重新计时',
    noNotes: '此页没有备注。',
  },
};
