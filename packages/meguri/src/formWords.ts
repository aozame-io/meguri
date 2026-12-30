/** What the panel says about the form of a shape, in each language. */
import type { LeverName } from '@meguri-dev/core/internal';

export type FormWords = {
  formDetails: string;
  /** What can be pulled on the drawing too. */
  levers: Readonly<Record<LeverName, string>>;
  startAngle: string;
  endAngle: string;
  arcWidth: string;
  /** Of a polygon or a star. */
  cornerCount: string;
  starDepth: string;
  isoAngle: string;
  glass: string;
  doubleEdge: string;
  /** Between the shape and the lines that end at it. */
  roomForLines: string;
};

export const FORM_WORDS: Readonly<Record<'en' | 'ja' | 'zh', FormWords>> = {
  en: {
    formDetails: 'Details of the form',
    levers: {
      size: 'Measure of the form',
      dx: 'Measure across',
      dx2: 'Length of the head at the end',
      dy: 'Measure down',
      arrowHead: 'Breadth of the head',
      arrowWidth: 'Breadth of the shaft',
      arrowSize: 'Length of the head',
      notch: 'Notch at the end',
      position: 'Place of the foot',
      position2: 'Place of the tip',
      base: 'Breadth of the foot',
      startSize: 'Size of the title',
      tabWidth: 'Width of the tab',
      tabHeight: 'Height of the tab',
      jettyWidth: 'Width of the plugs',
      jettyHeight: 'Height of the plugs',
      width: 'Width of the title',
      height: 'Height of the title',
      arcSize: 'Radius',
    },
    startAngle: 'From the angle',
    endAngle: 'To the angle',
    arcWidth: 'Breadth of the ring',
    cornerCount: 'Corners',
    starDepth: 'Inner radius',
    isoAngle: 'Slope',
    glass: 'Glass shine',
    doubleEdge: 'Second edge inside',
    roomForLines: 'Gap to the lines',
  },
  ja: {
    formDetails: '形の調整',
    levers: {
      size: '形の寸法',
      dx: '横の寸法',
      dx2: '先の矢じりの長さ',
      dy: '縦の寸法',
      arrowHead: '矢じりの幅',
      arrowWidth: '軸の太さ',
      arrowSize: '矢じりの長さ',
      notch: '後ろの切り込み',
      position: '足の付け根の位置',
      position2: '足の先の位置',
      base: '足の幅',
      startSize: '見出しの大きさ',
      tabWidth: 'つまみの幅',
      tabHeight: 'つまみの高さ',
      jettyWidth: '差し込み口の幅',
      jettyHeight: '差し込み口の高さ',
      width: '見出しの幅',
      height: '見出しの高さ',
      arcSize: '半径',
    },
    startAngle: '始まりの角度',
    endAngle: '終わりの角度',
    arcWidth: '輪の太さ',
    cornerCount: '角の数',
    starDepth: '内側の半径',
    isoAngle: '傾き',
    glass: 'ガラスのつや',
    doubleEdge: '枠を二重にする',
    roomForLines: '線とのすき間',
  },
  zh: {
    formDetails: '形状调整',
    levers: {
      size: '形状尺寸',
      dx: '横向尺寸',
      dx2: '末端箭头长度',
      dy: '纵向尺寸',
      arrowHead: '箭头宽度',
      arrowWidth: '箭杆粗细',
      arrowSize: '箭头长度',
      notch: '尾部缺口',
      position: '尾巴根部的位置',
      position2: '尾巴尖端的位置',
      base: '尾巴宽度',
      startSize: '标题大小',
      tabWidth: '标签宽度',
      tabHeight: '标签高度',
      jettyWidth: '接口宽度',
      jettyHeight: '接口高度',
      width: '标题宽度',
      height: '标题高度',
      arcSize: '半径',
    },
    startAngle: '起始角度',
    endAngle: '结束角度',
    arcWidth: '圆环粗细',
    cornerCount: '角的数量',
    starDepth: '内侧半径',
    isoAngle: '倾斜度',
    glass: '玻璃光泽',
    doubleEdge: '双层边框',
    roomForLines: '与线的间隙',
  },
};
