import type { Passage } from '@meguri-dev/core';
import type { CueName, PassagePlace } from '@meguri-dev/core/internal';

import { DEED_WORDS, type DeedWords } from './deedWords';
import { EASE_WORDS, type EaseWords } from './easeWords';
import { FLOW_WORDS, type FlowWords } from './flowWords';
import { MOTION_WORDS, type MotionWords } from './motionWords';

/** The words of the window that plays the drawing, in each language. */
export type PlayWords = DeedWords &
  EaseWords &
  FlowWords &
  MotionWords & {
    /** The button in the bar, and the title of the window. */
    play: string;
    playBack: string;
    playRestart: string;
    /** The list of the ways through the screens, and the first in it. */
    playScenario: string;
    playAll: string;
    /** The name of the buttons that lead to other screens. */
    playMoves: string;
    /** The list of the screens that it can begin with, and the first in it. */
    playFrom: string;
    playChosen: string;
    /** The list of what the screens are seen in. */
    playOn: string;
    playDevices: Readonly<Record<'none' | 'phone' | 'tablet' | 'computer', string>>;
    /** On a screen that leads nowhere. */
    playEnd: string;
    /** What to do about that, for whoever can edit the drawing. */
    playHint: string;
    /** On the button, a part of its name. */
    playShort: string;
    /** Other words by which that button is found. */
    playFinds: string;
    playClose: string;
    /** How the screen that a line leads to comes. */
    passage: string;
    passageAs: string;
    passages: Readonly<Record<Passage['as'] | 'none', string>>;
    passageFrom: string;
    /** The same field for what is laid over the last screen. */
    passageStands: string;
    passageSides: Readonly<Record<PassagePlace | 'middle', string>>;
    passageTime: string;
    passageEase: string;
    /** The color on the screen behind one that lies on it. */
    passageShade: string;
    passageKeeps: string;
    /** For a line that stays on its screen. */
    passageHere: string;
    passageNothing: string;
    /** What begins it: a press, or something else. */
    trigger: string;
    triggers: Readonly<Record<CueName | 'press', string>>;
    triggerKey: string;
    triggerWait: string;
    /** A time in a video. */
    triggerMoment: string;
  };

export const PLAY_WORDS: Readonly<Record<'en' | 'ja' | 'zh', PlayWords>> = {
  en: {
    ...DEED_WORDS.en,
    ...EASE_WORDS.en,
    ...FLOW_WORDS.en,
    ...MOTION_WORDS.en,
    play: 'Try the screens',
    playBack: 'Back',
    playRestart: 'Start again',
    playScenario: 'Scenario',
    playAll: 'All screens',
    playMoves: 'Go on to',
    playFrom: 'Begin with',
    playChosen: 'What was chosen',
    playOn: 'Seen on',
    playDevices: { none: 'No device', phone: 'Phone', tablet: 'Tablet', computer: 'Computer' },
    playEnd: 'Nothing leads on from here.',
    playHint:
      'Choose a button and take a screen from “A press leads to”, or draw a line to one. A press on it then leads there.',
    playShort: 'Try',
    playFinds: 'prototype preview play present simulate run',
    playClose: 'Close',
    passage: 'While you try the screens',
    passageAs: 'The next screen',
    passages: {
      none: 'Is there at once',
      fade: 'Fades in',
      morph: 'What is on both moves to its new place',
      push: 'Pushes the last one away',
      slide: 'Slides over the last one',
      over: 'Lies on the last one',
      swap: 'Takes the place of what lies on top',
      scroll: 'Scrolls to it',
    },
    passageFrom: 'It comes from',
    passageStands: 'It stands',
    passageSides: {
      middle: 'In the middle',
      right: 'Right',
      left: 'Left',
      top: 'Top',
      bottom: 'Bottom',
      topLeft: 'Top left',
      topRight: 'Top right',
      bottomLeft: 'Bottom left',
      bottomRight: 'Bottom right',
      under: 'Under what is pressed',
    },
    passageTime: 'Takes',
    passageEase: 'Speed',
    passageShade: 'Color on the screen behind',
    passageKeeps: 'Stays when you press beside it',
    passageHere: 'On the same screen',
    passageNothing: 'Does nothing',
    trigger: 'Begins',
    triggers: {
      press: 'With a press',
      hover: 'As long as the pointer is over it',
      enter: 'When the pointer comes over it',
      leave: 'When the pointer leaves it',
      hold: 'As long as it is held down',
      down: 'When it is pressed down',
      up: 'When it is let go',
      drag: 'When it is dragged',
      key: 'With a key',
      wait: 'After a while',
      moment: 'When the video comes to a time',
      end: 'When the video ends',
    },
    triggerKey: 'Key (press it here)',
    triggerWait: 'After',
    triggerMoment: 'Time in the video',
  },
  ja: {
    ...DEED_WORDS.ja,
    ...EASE_WORDS.ja,
    ...FLOW_WORDS.ja,
    ...MOTION_WORDS.ja,
    play: '画面を試す',
    playBack: '戻る',
    playRestart: '最初から',
    playScenario: 'シナリオ',
    playAll: 'すべての画面',
    playMoves: '次に進む',
    playFrom: '始める画面',
    playChosen: '選んでいた画面',
    playOn: '見る端末',
    playDevices: {
      none: '端末なし',
      phone: 'スマートフォン',
      tablet: 'タブレット',
      computer: 'パソコン',
    },
    playEnd: 'ここから進む先はありません。',
    playHint:
      'ボタンを選んで「押すと進む画面」を決めるか、ほかの画面へ線を引くと、押して進めるようになります。',
    playShort: '試す',
    playFinds: 'プロトタイプ 試作 再生 プレビュー 実行 デモ',
    playClose: '閉じる',
    passage: '画面を試すときの動き',
    passageAs: '次の画面の出方',
    passages: {
      none: 'すぐに切り替える',
      fade: 'ふわっと切り替える',
      morph: '同じ図形が次の場所へ動く',
      push: '前の画面を押し出す',
      slide: '前の画面にかぶさる',
      over: '前の画面に重ねて出す',
      swap: '重ねてあるものと入れ替える',
      scroll: 'そこまでスクロールする',
    },
    passageFrom: '出てくる向き',
    passageStands: '出す場所',
    passageSides: {
      middle: '真ん中',
      right: '右',
      left: '左',
      top: '上',
      bottom: '下',
      topLeft: '左上',
      topRight: '右上',
      bottomLeft: '左下',
      bottomRight: '右下',
      under: '押したもののすぐ下',
    },
    passageTime: 'かける時間',
    passageEase: '速さの変化',
    passageShade: '後ろの画面にかける色',
    passageKeeps: '外側を押しても閉じない',
    passageHere: '同じ画面の中で',
    passageNothing: '何もしない',
    trigger: 'きっかけ',
    triggers: {
      press: '押したとき',
      hover: 'ポインターをのせている間',
      enter: 'ポインターがのったとき',
      leave: 'ポインターが離れたとき',
      hold: '押し続けている間',
      down: '押し込んだとき',
      up: '指を離したとき',
      drag: 'ドラッグしたとき',
      key: 'キーを押したとき',
      wait: '時間がたったとき',
      moment: '動画が決めた時刻に来たとき',
      end: '動画が終わったとき',
    },
    triggerKey: 'キー（ここで押す）',
    triggerWait: '待つ時間',
    triggerMoment: '動画の時刻',
  },
  zh: {
    ...DEED_WORDS.zh,
    ...EASE_WORDS.zh,
    ...FLOW_WORDS.zh,
    ...MOTION_WORDS.zh,
    play: '试用页面',
    playBack: '返回',
    playRestart: '重新开始',
    playScenario: '场景',
    playAll: '所有页面',
    playMoves: '前往',
    playFrom: '起始页面',
    playChosen: '选中的页面',
    playOn: '显示设备',
    playDevices: { none: '无设备', phone: '手机', tablet: '平板电脑', computer: '电脑' },
    playEnd: '从这里没有后续页面。',
    playHint: '选中按钮并设置“点按后前往”，或向其他页面画一条线，点按按钮即可前往。',
    playShort: '试用',
    playFinds: '原型 预览 播放 演示 运行',
    playClose: '关闭',
    passage: '试用页面时的动画',
    passageAs: '下一页面的出现方式',
    passages: {
      none: '立即切换',
      fade: '淡入',
      morph: '相同的图形移动到新位置',
      push: '推开上一页面',
      slide: '滑动覆盖上一页面',
      over: '叠放在上一页面上',
      swap: '替换叠放在上面的内容',
      scroll: '滚动到该位置',
    },
    passageFrom: '出现方向',
    passageStands: '显示位置',
    passageSides: {
      middle: '中间',
      right: '右',
      left: '左',
      top: '上',
      bottom: '下',
      topLeft: '左上',
      topRight: '右上',
      bottomLeft: '左下',
      bottomRight: '右下',
      under: '点按对象的正下方',
    },
    passageTime: '用时',
    passageEase: '速度变化',
    passageShade: '后方页面上的颜色',
    passageKeeps: '点按外侧时不关闭',
    passageHere: '在同一页面内',
    passageNothing: '无动作',
    trigger: '触发方式',
    triggers: {
      press: '点按时',
      hover: '指针停留期间',
      enter: '指针移入时',
      leave: '指针移出时',
      hold: '按住期间',
      down: '按下时',
      up: '松开时',
      drag: '拖动时',
      key: '按下按键时',
      wait: '经过一段时间后',
      moment: '视频到达指定时间时',
      end: '视频结束时',
    },
    triggerKey: '按键（在此按下）',
    triggerWait: '等待时间',
    triggerMoment: '视频中的时间',
  },
};
