import React from 'react';
import { CharKey, ItemType } from '../../game/constants';

export const QUICK_EMOTES = [
  { icon: '😄', text: '开心!' },
  { icon: '😜', text: '略略略' },
  { icon: '🔥', text: '冲鸭!' },
  { icon: '💦', text: '慌了慌了' },
  { icon: '👏', text: '666!' },
  { icon: '💤', text: '快点呀~' },
  { icon: '👊', text: '啊哒哒~啊哒哒哒~' },
  { icon: '🤭', text: '噗噗噗~' },
];

// 头像框与道具列表固定排序（优先级从高到低：泡泡罩、炸弹、饼干、蛋糕、奶茶）
export const ITEM_PRIORITY_ORDER: ItemType[] = ['shield', 'missile', 'refuel', 'sixDie', 'twinDice'];

export const SKILL_HEX_CLIP: React.CSSProperties = {
  clipPath: 'polygon(50% 2%, 95% 26%, 95% 74%, 50% 98%, 5% 74%, 5% 26%)',
};

export interface TopToastItem {
  id: string;
  kind: 'gift' | 'splash' | 'lantern';
  charKey: CharKey;
  item?: ItemType | null;
  playerName?: string;
  questType?: 'gift' | 'bubu';
  actorName?: string | null;
  detail?: string | null;
  targetCharKey?: CharKey | null;
  targetName?: string | null;
  text?: string | null;
  exiting?: boolean;
}

export function renderTalentSvg(charKey: CharKey) {
  switch (charKey) {
    case 'yier':
      // 甜梦先发：弯月与启程星
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14.5 4.2a7.8 7.8 0 1 0 5.3 12.1 6.4 6.4 0 0 1-5.3-12.1z" fill="currentColor" opacity="0.22" />
          <path d="M14.5 4.2a7.8 7.8 0 1 0 5.3 12.1 6.4 6.4 0 0 1-5.3-12.1z" />
          <path d="M18 5.2v3M16.5 6.7h3" strokeWidth="2.1" />
        </svg>
      );
    case 'caomei':
      // 元气蹦跳：弹跳弧线箭头
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4.5 16.5c2.2-6 5.5-8.5 8-8.5s4.8 2.5 6.8 7" />
          <polyline points="15.5 14 19.3 15.2 20.2 11.3" />
          <circle cx="4.5" cy="17.5" r="1.6" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'xiangyu':
      // 星愿百宝袋：双卡礼包
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4.5" y="7" width="9.5" height="12.5" rx="2" fill="currentColor" opacity="0.16" />
          <rect x="4.5" y="7" width="9.5" height="12.5" rx="2" />
          <rect x="10.2" y="4.5" width="9.5" height="12.5" rx="2" fill="#ffffff" />
          <path d="M15 8.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8.8-1.7z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'bubu':
      // 三盾守门：守护盾牌
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3.5l7 2.8v5.4c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6.3l7-2.8z" fill="currentColor" opacity="0.2" />
          <path d="M12 3.5l7 2.8v5.4c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6.3l7-2.8z" />
          <path d="M9.3 11.8l1.9 2 3.6-3.8" />
        </svg>
      );
    case 'mocha':
      // 茶香反震：反冲震荡波
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3.1" fill="currentColor" />
          <path d="M7.2 7.2a6.8 6.8 0 0 0 0 9.6M16.8 7.2a6.8 6.8 0 0 1 0 9.6" />
          <path d="M4.3 4.8a10.4 10.4 0 0 0 0 14.4M19.7 4.8a10.4 10.4 0 0 1 0 14.4" opacity="0.72" />
        </svg>
      );
    case 'haiyan':
      // 顺风破蛋：疾风羽翼
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 9.5h11.5a2.5 2.5 0 1 0-2.3-3.5" />
          <path d="M3.5 13.5h14.5a2.4 2.4 0 1 1-2.2 3.3" />
          <path d="M6 17.5h6.5" />
        </svg>
      );
  }
}
