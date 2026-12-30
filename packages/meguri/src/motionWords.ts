import type { MotionAgain, MotionKind, MotionWay } from '@meguri-dev/core/internal';

/** What the editor says of shapes that move by themselves, in each language. */
export type MotionWords = {
  motion: string;
  /** One of those that are often wanted, or one of its own. */
  motionLike: string;
  motionKinds: Readonly<Record<MotionKind | 'none' | 'own', string>>;
  motionLength: string;
  motionAgain: string;
  motionAgains: Readonly<Record<MotionAgain | 'once', string>>;
  motionWays: Readonly<Record<MotionWay, string>>;
  /** Opens the times below the drawing. */
  showTimes: string;
  timeline: string;
  time: string;
  /** Such as `0.6 s`. */
  seconds: (seconds: string) => string;
  playMotions: string;
  pauseMotions: string;
  closeTimes: string;
  /** What is moved by hand counts for the time that is shown. */
  recordMotions: string;
  /** With nothing on the page that moves. */
  noMotions: string;
  /** A key: such as `Size 110% at 0.6 s`. */
  motionKey: (what: string, seconds: string) => string;
  keyEase: string;
  removeKey: string;
  /** For an SVG file. */
  svgMoves: string;
  /** While a video is made of them. */
  makingVideo: (percent: number) => string;
};

export const MOTION_WORDS: Readonly<Record<'en' | 'ja' | 'zh', MotionWords>> = {
  en: {
    motion: 'Motion',
    motionLike: 'Moves',
    motionKinds: {
      none: 'Not at all',
      own: 'In its own way',
      appear: 'Fades in',
      rise: 'Rises into place',
      grow: 'Grows into place',
      turn: 'Turns around',
      pulse: 'Grows and shrinks',
      sway: 'Goes to and fro',
      slide: 'Slides in from the left',
      drop: 'Drops into place',
      draw: 'Draws its line',
      vanish: 'Fades out',
      flip: 'Turns to the front',
      shake: 'Shakes',
      blink: 'Fades and comes back',
    },
    motionLength: 'Lasts',
    motionAgain: 'Repeats',
    motionAgains: { once: 'Once', loop: 'Again and again', back: 'There and back' },
    motionWays: {
      x: 'Across',
      y: 'Down',
      scale: 'Size',
      turn: 'Turn',
      opacity: 'Opacity',
      drawn: 'Line drawn',
      tiltX: 'Tip back',
      tiltY: 'Turn sideways',
      depth: 'Nearer',
    },
    showTimes: 'Edit the times…',
    timeline: 'Timeline',
    time: 'Time',
    seconds: (seconds) => `${seconds} s`,
    playMotions: 'Play the motions',
    pauseMotions: 'Pause the motions',
    closeTimes: 'Close the timeline',
    recordMotions: 'Record what I move',
    noMotions: 'Nothing moves on this page yet. Choose a shape, and how it moves.',
    motionKey: (what, seconds) => `${what} at ${seconds}`,
    keyEase: 'Speed',
    removeKey: 'Remove this key',
    svgMoves: 'Shapes move',
    makingVideo: (percent) => `Making the video… ${String(percent)}%`,
  },
  ja: {
    motion: '動き',
    motionLike: '動き方',
    motionKinds: {
      none: '動かない',
      own: '自分で決めた動き',
      appear: 'だんだん現れる',
      rise: '下から現れる',
      grow: '大きくなって現れる',
      turn: '回り続ける',
      pulse: '大きくなったり小さくなったり',
      sway: '行ったり来たり',
      slide: '左からすべり込む',
      drop: '上から落ちてはずむ',
      draw: '線を描いていく',
      vanish: 'だんだん消える',
      flip: 'めくれて現れる',
      shake: '小さく震える',
      blink: '薄くなって戻る',
    },
    motionLength: '長さ',
    motionAgain: '繰り返し',
    motionAgains: { once: '1 回だけ', loop: '最初から何度も', back: '行って戻る' },
    motionWays: {
      x: '横',
      y: '縦',
      scale: '大きさ',
      turn: '回転',
      opacity: '不透明度',
      drawn: '線の描き具合',
      tiltX: '奥へ倒す',
      tiltY: '横へ向ける',
      depth: '手前に出す',
    },
    showTimes: '時間を編集…',
    timeline: 'タイムライン',
    time: '時刻',
    seconds: (seconds) => `${seconds} 秒`,
    playMotions: '動きを再生',
    pauseMotions: '動きを止める',
    closeTimes: 'タイムラインを閉じる',
    recordMotions: '動かした所を記録',
    noMotions: 'このページには、まだ動くものがありません。図形を選んで、動き方を決めてください。',
    motionKey: (what, seconds) => `${seconds}に ${what}`,
    keyEase: '速さ',
    removeKey: 'この時刻の値を削除',
    svgMoves: '図形を動かす',
    makingVideo: (percent) => `動画を作っています… ${String(percent)}%`,
  },
  zh: {
    motion: '动画',
    motionLike: '方式',
    motionKinds: {
      none: '不动',
      own: '自定义',
      appear: '渐渐出现',
      rise: '从下方出现',
      grow: '放大出现',
      turn: '不停旋转',
      pulse: '时大时小',
      sway: '来回移动',
      slide: '从左侧滑入',
      drop: '落下并弹起',
      draw: '逐渐画出线条',
      vanish: '淡出',
      flip: '翻转出现',
      shake: '抖动',
      blink: '变淡再恢复',
    },
    motionLength: '时长',
    motionAgain: '重复',
    motionAgains: { once: '一次', loop: '反复', back: '往返' },
    motionWays: {
      x: '横向',
      y: '纵向',
      scale: '大小',
      turn: '旋转',
      opacity: '不透明度',
      drawn: '线条画出的部分',
      tiltX: '向后倾斜',
      tiltY: '向侧面转',
      depth: '靠近',
    },
    showTimes: '编辑时间…',
    timeline: '时间轴',
    time: '时刻',
    seconds: (seconds) => `${seconds} 秒`,
    playMotions: '播放动画',
    pauseMotions: '暂停动画',
    closeTimes: '关闭时间轴',
    recordMotions: '记录我的移动',
    noMotions: '此页面还没有会动的内容。请选择图形，再选择它的动画方式。',
    motionKey: (what, seconds) => `${seconds}时 ${what}`,
    keyEase: '速度',
    removeKey: '删除这个时刻的值',
    svgMoves: '图形会动',
    makingVideo: (percent) => `正在生成视频… ${String(percent)}%`,
  },
};
